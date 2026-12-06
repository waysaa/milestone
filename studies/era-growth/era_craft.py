"""Shared high-craft Blender sculpting, procedural PBR grain+normal atlas, and BVH AO baking engine.

Designed to bring Medieval-grade tactile surface quality (grain diffuse + normal map +
baked crevice ambient occlusion + sculpted architectural details) to Ancient, Sailing,
Industrial, and Medieval eras while keeping per-building triangle budgets lean for 60 FPS.
"""
import gzip
import math
import random
from functools import lru_cache
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from coplanar_faces import partition_surfaces

TAU = math.tau
rng = random.Random(2026)


@lru_cache(maxsize=512)
def hex_to_linear(hexcode: str):
    h = hexcode.lstrip('#')
    def lin(x):
        x = int(x, 16) / 255.0
        return ((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92
    return (lin(h[0:2]), lin(h[2:4]), lin(h[4:6]))


def pick(v):
    return rng.choice(v) if isinstance(v, (list, tuple)) else v


def tint_hex(hexcode, factor: float) -> str:
    h = pick(hexcode).lstrip('#')
    vals = [max(0, min(255, int(round(int(h[i:i+2], 16) * factor)))) for i in (0, 2, 4)]
    return f'{vals[0]:02x}{vals[1]:02x}{vals[2]:02x}'


def init_blender_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def era_material_atlas(era: str = 'industrial', roughness: float = 0.84, normal_strength: float = 0.45):
    """Build a packed 512x512 4-quadrant procedural grain diffuse + tangent-space normal atlas.

    Quadrants (col, row) in UV space:
      (0, 0): Timber / thatch / wood planks / bark grain
      (1, 0): Masonry / brick courses / ashlar stone / adobe plaster
      (0, 1): Roof tiles / corrugated metal / slate courses / reed weave
      (1, 1): Metal / iron / smooth lime / glass / trim subtle grain
    """
    size = 512
    yy, xx = np.mgrid[0:size, 0:size]
    rgen = np.random.default_rng({'ancient': 31, 'sailing': 47, 'industrial': 73, 'medieval': 17}.get(era, 19))
    noise = rgen.normal(0.0, 1.0, (size, size))
    values = np.empty((size, size), dtype=np.float32)

    for row in range(2):
        for col in range(2):
            sl = np.s_[row * 256:(row + 1) * 256, col * 256:(col + 1) * 256]
            x = xx[sl].astype(np.float32) - col * 256.0
            y = yy[sl].astype(np.float32) - row * 256.0
            wave = np.sin(x * 0.075) + np.cos(y * 0.065 + x * 0.028)

            if (col, row) == (0, 0):
                # Wood planks / split timber / vertical fibers
                warp = 1.6 * np.sin(x * 0.024) + 0.9 * np.sin(x * 0.011 + y * 0.026)
                grain = y * 0.36 + warp
                rings = np.sin(grain) + 0.35 * np.sin(2.2 * grain)
                seams = (np.abs(((x % 32.0) - 16.0)) > 15.0).astype(np.float32)
                vals = 0.91 + 0.052 * rings + 0.022 * wave - 0.065 * seams + 0.018 * noise[sl]
            elif (col, row) == (1, 0):
                if era == 'ancient':
                    # Hand-packed clay / mudbrick / rough dry-stone texture
                    courses = np.sin(y * 0.24 + 0.6 * np.sin(x * 0.06))
                    daub = np.sin(x * 0.14 + y * 0.08) * 0.5 + np.cos(x * 0.27 - y * 0.19) * 0.5
                    vals = 0.91 + 0.045 * courses + 0.032 * daub + 0.034 * noise[sl]
                else:
                    # Crisp running-bond brick / coursed ashlar masonry
                    row_idx = np.floor(y / 16.0)
                    mortar_h = ((y % 16.0) < 1.6).astype(np.float32)
                    x_off = (x + (row_idx % 2) * 16.0) % 32.0
                    mortar_v = (x_off < 1.5).astype(np.float32)
                    mortar = np.maximum(mortar_h, mortar_v)
                    brick_var = np.sin(row_idx * 3.7 + np.floor((x + (row_idx % 2) * 16.0) / 32.0) * 7.1)
                    vals = 0.93 + 0.035 * brick_var + 0.018 * wave - 0.085 * mortar + 0.024 * noise[sl]
            elif (col, row) == (0, 1):
                if era == 'ancient':
                    # Dense woven reed / layered thatch fibers
                    fibers = np.sin(x * 0.85 + 0.7 * np.sin(y * 0.18))
                    tiers = ((y % 24.0) < 2.2).astype(np.float32)
                    vals = 0.90 + 0.055 * fibers - 0.08 * tiers + 0.025 * noise[sl]
                elif era == 'industrial':
                    # Slate shingle / standing-seam & corrugated iron roof
                    rib = np.sin(x * 0.55)
                    course = ((y % 20.0) < 1.6).astype(np.float32)
                    vals = 0.91 + 0.042 * rib - 0.065 * course + 0.022 * noise[sl]
                else:
                    # Curved terracotta / slate roof tiles
                    arch_tile = np.sin(x * 0.42)
                    lap = ((y % 18.0) < 1.8).astype(np.float32)
                    vals = 0.92 + 0.048 * arch_tile - 0.075 * lap + 0.02 * noise[sl]
            else:
                # Subtle plaster / iron / trim / glass sheen grain
                vals = 0.955 + 0.018 * wave + 0.015 * noise[sl]

            values[sl] = np.clip(vals, 0.70, 1.0)

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = values[:, :, None]

    # Compute tangent-space normal map per quadrant to prevent cross-quadrant seam bleed
    normal = np.ones((size, size, 4), dtype=np.float32)
    for row in range(2):
        for col in range(2):
            sl = np.s_[row * 256:(row + 1) * 256, col * 256:(col + 1) * 256]
            gy, gx = np.gradient(values[sl])
            nx = 0.5 - np.clip(gx * 2.2, -0.24, 0.24)
            ny = 0.5 - np.clip(gy * 2.2, -0.24, 0.24)
            nz = np.sqrt(np.maximum(0.02, 1.0 - (nx * 2.0 - 1.0) ** 2 - (ny * 2.0 - 1.0) ** 2)) * 0.5 + 0.5
            normal[sl][..., 0] = nx
            normal[sl][..., 1] = ny
            normal[sl][..., 2] = nz

    im = bpy.data.images.new(f'{era}_grain_atlas', width=size, height=size)
    im.pixels.foreach_set(rgba.ravel())
    im.pack()

    bump = bpy.data.images.new(f'{era}_normal_atlas', width=size, height=size)
    bump.colorspace_settings.name = 'Non-Color'
    bump.pixels.foreach_set(normal.ravel())
    bump.pack()

    mat = bpy.data.materials.new(f'{era}_crafted_pbr')
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = roughness

    tex = nodes.new('ShaderNodeTexImage')
    tex.image = im
    vcol = nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'Pigment'
    mix = nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    links.new(vcol.outputs['Color'], mix.inputs[1])
    links.new(tex.outputs['Color'], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs['Base Color'])

    btex = nodes.new('ShaderNodeTexImage')
    btex.image = bump
    nmap = nodes.new('ShaderNodeNormalMap')
    nmap.inputs['Strength'].default_value = normal_strength
    links.new(btex.outputs['Color'], nmap.inputs['Color'])
    links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def _pack_tile_material(name: str, values: np.ndarray, roughness: float = 0.84, metallic: float = 0.0,
                        normal_strength: float = 0.45, emission_strength: float = 0.0):
    """Create a seamless single-surface tileable PBR material with vertex color multiply."""
    size = values.shape[0]
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = values[:, :, None]

    # Periodic gradient for seamless normal tiling
    gx = 0.5 * (np.roll(values, -1, axis=1) - np.roll(values, 1, axis=1))
    gy = 0.5 * (np.roll(values, -1, axis=0) - np.roll(values, 1, axis=0))
    normal = np.ones((size, size, 4), dtype=np.float32)
    nx = 0.5 - np.clip(gx * 2.4, -0.26, 0.26)
    ny = 0.5 - np.clip(gy * 2.4, -0.26, 0.26)
    nz = np.sqrt(np.maximum(0.02, 1.0 - (nx * 2.0 - 1.0) ** 2 - (ny * 2.0 - 1.0) ** 2)) * 0.5 + 0.5
    normal[..., 0] = nx
    normal[..., 1] = ny
    normal[..., 2] = nz

    im = bpy.data.images.new(f'{name}_grain', width=size, height=size)
    im.pixels.foreach_set(rgba.ravel())
    im.pack()

    bump = bpy.data.images.new(f'{name}_normal', width=size, height=size)
    bump.colorspace_settings.name = 'Non-Color'
    bump.pixels.foreach_set(normal.ravel())
    bump.pack()

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic

    tex = nodes.new('ShaderNodeTexImage')
    tex.image = im
    vcol = nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'Pigment'
    mix = nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    links.new(vcol.outputs['Color'], mix.inputs[1])
    links.new(tex.outputs['Color'], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs['Base Color'])

    if emission_strength > 0.0 and 'Emission Color' in bsdf.inputs:
        links.new(vcol.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = emission_strength

    btex = nodes.new('ShaderNodeTexImage')
    btex.image = bump
    nmap = nodes.new('ShaderNodeNormalMap')
    nmap.inputs['Strength'].default_value = normal_strength
    links.new(btex.outputs['Color'], nmap.inputs['Color'])
    links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def era_material_set(era: str = 'industrial'):
    """Build dedicated seamless-tiling PBR materials per surface class (crisp bricks, metallic iron, glossy glass)."""
    size = 256
    yy, xx = np.mgrid[0:size, 0:size]
    x = xx.astype(np.float32)
    y = yy.astype(np.float32)
    rgen = np.random.default_rng({'ancient': 31, 'sailing': 47, 'industrial': 73, 'medieval': 17}.get(era, 19))
    noise = rgen.normal(0.0, 1.0, (size, size)).astype(np.float32)
    two_pi = 2.0 * math.pi / size
    wave = np.sin(x * two_pi * 3.0) + np.cos(y * two_pi * 3.0 + x * two_pi)

    # Wood planks (seamless)
    warp = 1.4 * np.sin(x * two_pi * 2.0) + 0.8 * np.sin(x * two_pi + y * two_pi * 2.0)
    rings = np.sin(y * two_pi * 12.0 + warp) + 0.3 * np.sin(y * two_pi * 24.0 + warp)
    seams = (np.abs(((x % 32.0) - 16.0)) > 15.0).astype(np.float32)
    wood_v = np.clip(0.91 + 0.048 * rings + 0.018 * wave - 0.06 * seams + 0.016 * noise, 0.72, 1.0)

    # Running-bond brick / ashlar masonry (seamless 16 rows x 8 cols per tile)
    row_idx = np.floor(y / 16.0)
    mortar_h = ((y % 16.0) < 1.6).astype(np.float32)
    x_off = (x + (row_idx % 2) * 16.0) % 32.0
    mortar_v = (x_off < 1.5).astype(np.float32)
    mortar = np.maximum(mortar_h, mortar_v)
    brick_var = np.sin(row_idx * 3.7 + np.floor(((x + (row_idx % 2) * 16.0) % size) / 32.0) * 7.1)
    masonry_v = np.clip(0.93 + 0.036 * brick_var + 0.016 * wave - 0.09 * mortar + 0.022 * noise, 0.70, 1.0)

    # Roof slate / terracotta tile courses (seamless)
    arch_tile = np.sin(x * two_pi * 16.0)
    lap = ((y % 16.0) < 1.6).astype(np.float32)
    roof_v = np.clip(0.92 + 0.045 * arch_tile - 0.075 * lap + 0.02 * noise, 0.72, 1.0)

    # Smooth stone / plaster / trim (seamless)
    trim_v = np.clip(0.955 + 0.016 * wave + 0.014 * noise, 0.80, 1.0)

    # Brushed cast iron / steel (seamless, metallic!)
    rivet = (((x % 32.0) < 2.2) & ((y % 32.0) < 2.2)).astype(np.float32)
    metal_v = np.clip(0.92 + 0.025 * np.sin(y * two_pi * 16.0) + 0.04 * rivet + 0.018 * noise, 0.74, 1.0)

    # Architectural window glass (smooth subtle sheen)
    glass_v = np.clip(0.96 + 0.02 * np.sin(y * two_pi * 4.0) + 0.008 * noise, 0.86, 1.0)

    return {
        CraftWorkshop.WOOD: _pack_tile_material(f'{era}_wood', wood_v, roughness=0.84, normal_strength=0.45),
        CraftWorkshop.MASONRY: _pack_tile_material(f'{era}_masonry', masonry_v, roughness=0.86, normal_strength=0.52),
        CraftWorkshop.ROOF: _pack_tile_material(f'{era}_roof', roof_v, roughness=0.78, normal_strength=0.48),
        CraftWorkshop.TRIM: _pack_tile_material(f'{era}_trim', trim_v, roughness=0.80, normal_strength=0.28),
        CraftWorkshop.METAL: _pack_tile_material(f'{era}_metal', metal_v, roughness=0.38, metallic=0.72, normal_strength=0.42),
        CraftWorkshop.GLASS: _pack_tile_material(f'{era}_glass', glass_v, roughness=0.22, metallic=0.14, normal_strength=0.10),
        CraftWorkshop.LIT: _pack_tile_material(f'{era}_lit', glass_v, roughness=0.28, metallic=0.05, normal_strength=0.08, emission_strength=0.32),
    }


class CraftWorkshop:
    """Mesh builder with quadrant-tagged UV projection (or multi-material world-space tiling) & fast BVH AO."""

    # Surface class constants
    WOOD = (0, 0)
    MASONRY = (1, 0)
    ROOF = (0, 1)
    TRIM = (1, 1)
    METAL = (2, 0)
    GLASS = (2, 1)
    LIT = (2, 2)

    AO_RAYS = (
        (-0.48, -0.45, 0.75),
        (0.62, 0.28, 0.73),
        (-0.26, 0.72, 0.64),
        (0.32, -0.68, 0.66),
        (0.0, 0.0, 1.0),
    )

    def __init__(self, material):
        self.materials = material if isinstance(material, dict) else None
        self.material = None if self.materials else material
        self.clear()

    def clear(self):
        self.verts = []
        self.faces = []
        self.paint = []
        self.quads = []
        self.smooth = []

    def mesh(self, verts, faces, col, quad=(1, 0), smooth=False):
        c = pick(col)
        base = len(self.verts)
        self.verts.extend((float(v[0]), float(v[1]), float(v[2])) for v in verts)
        for f in faces:
            self.faces.append(tuple(base + i for i in f))
            self.paint.append(c)
            self.quads.append(quad)
            self.smooth.append(smooth)

    def build(self, name: str, pivot=(0.0, 0.0, 0.0), ambient: bool = True, uv_scale: float = 2.6,
              resolve_overlaps: bool = False):
        original_faces = self.faces
        faces, owners = (partition_surfaces(self.verts, self.faces) if resolve_overlaps
                         else (self.faces, range(len(self.faces))))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], faces)
        mesh.update()

        mat_index_map = {}
        if self.materials:
            slot_order = [self.WOOD, self.MASONRY, self.ROOF, self.TRIM, self.METAL, self.GLASS, self.LIT]
            for key in slot_order:
                if key in self.materials:
                    mat_index_map[key] = len(mesh.materials)
                    mesh.materials.append(self.materials[key])
        else:
            mesh.materials.append(self.material)

        uv = mesh.uv_layers.new(name='CraftAtlas')
        pigment = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='CORNER')
        mesh.color_attributes.active_color = pigment

        tree = BVHTree.FromPolygons(self.verts, self.faces) if ambient and self.faces else None
        rays = [Vector(r).normalized() for r in self.AO_RAYS]

        for poly, owner in zip(mesh.polygons, owners):
            c, quad, smooth = self.paint[owner], self.quads[owner], self.smooth[owner]
            poly.use_smooth = smooth
            nx, ny, nz = abs(poly.normal.x), abs(poly.normal.y), abs(poly.normal.z)
            pts = [mesh.vertices[i].co for i in poly.vertices]
            if nz > max(nx, ny):
                a, b = 0, 1
            elif ny > nx:
                a, b = 0, 2
            else:
                a, b = 1, 2

            rgb = hex_to_linear(c)

            shade = 1.0
            if tree:
                origin = poly.center + poly.normal * 0.014
                hits = 0.0
                for ray in rays:
                    if poly.normal.dot(ray) > 0.05:
                        dist = tree.ray_cast(origin, ray, 1.85)[3]
                        if dist is not None:
                            hits += (1.0 - dist / 1.85)
                shade -= min(0.34, hits * 0.095)
                shade *= 0.93 + 0.07 * max(0.0, poly.normal.z)
                if poly.center.z < 0.45 and nz < 0.7:
                    shade *= 0.91 + 0.09 * (max(0.0, poly.center.z) / 0.45)

            if self.materials:
                slot_key = quad if quad in mat_index_map else self.TRIM
                poly.material_index = mat_index_map[slot_key]
                tile = max(1.2, uv_scale)
                for li, v in zip(poly.loop_indices, pts):
                    uv.data[li].uv = (v[a] / tile, v[b] / tile)
                    pigment.data[li].color = (rgb[0] * shade, rgb[1] * shade, rgb[2] * shade, 1.0)
            else:
                # Keep subdivided walls registered to their authored atlas rectangle.
                extent = [self.verts[i] for i in original_faces[owner]]
                u0 = min(v[a] for v in extent)
                v0 = min(v[b] for v in extent)
                du = max(0.35, max(v[a] for v in extent) - u0)
                dv = max(0.35, max(v[b] for v in extent) - v0)
                span_u = max(du, uv_scale)
                span_v = max(dv, uv_scale)
                col_q, row_q = quad if quad[0] < 2 else self.TRIM
                for li, v in zip(poly.loop_indices, pts):
                    lu = min(0.975, max(0.025, 0.025 + 0.95 * ((v[a] - u0) / span_u)))
                    lv = min(0.975, max(0.025, 0.025 + 0.95 * ((v[b] - v0) / span_v)))
                    uv.data[li].uv = ((col_q + lu) * 0.5, (row_q + lv) * 0.5)
                    pigment.data[li].color = (rgb[0] * shade, rgb[1] * shade, rgb[2] * shade, 1.0)

        if pivot != (0.0, 0.0, 0.0):
            mesh.transform(Matrix.Translation(-Vector(pivot)))
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = pivot
        self.clear()
        return obj


# ==================== GEOMETRY PRIMITIVES ====================

def qbox(w: CraftWorkshop, x, y, z, dx, dy, dz, col, quad=CraftWorkshop.MASONRY):
    """Lean 8-vertex, 6-quad solid box — fast for trim, sills, mullions, and frames."""
    hx, hy, hz = dx * 0.5, dy * 0.5, dz * 0.5
    vs = [
        (x - hx, y - hy, z - hz), (x + hx, y - hy, z - hz),
        (x + hx, y + hy, z - hz), (x - hx, y + hy, z - hz),
        (x - hx, y - hy, z + hz), (x + hx, y - hy, z + hz),
        (x + hx, y + hy, z + hz), (x - hx, y + hy, z + hz),
    ]
    fs = [
        (0, 3, 2, 1), (4, 5, 6, 7),
        (0, 1, 5, 4), (1, 2, 6, 5),
        (2, 3, 7, 6), (3, 0, 4, 7),
    ]
    w.mesh(vs, fs, col, quad=quad)


def bbox(w: CraftWorkshop, x, y, z, dx, dy, dz, col, quad=CraftWorkshop.MASONRY, bevel=0.035):
    """Chamfered solid block for primary walls, plinths, and stone piers."""
    t = min(bevel, dx * 0.14, dy * 0.14, dz * 0.2)
    if t < 0.008:
        qbox(w, x, y, z, dx, dy, dz, col, quad)
        return
    hx, hy = dx * 0.5, dy * 0.5
    def ring(a, b, k, h):
        return [
            (x - a + k, y - b, h), (x + a - k, y - b, h),
            (x + a, y - b + k, h), (x + a, y + b - k, h),
            (x + a - k, y + b, h), (x - a + k, y + b, h),
            (x - a, y + b - k, h), (x - a, y - b + k, h),
        ]
    vs = (
        ring(hx - t * 0.4, hy - t * 0.4, t * 0.5, z - dz * 0.5)
        + ring(hx, hy, t, z - dz * 0.5 + t)
        + ring(hx, hy, t, z + dz * 0.5 - t)
        + ring(hx - t * 0.4, hy - t * 0.4, t * 0.5, z + dz * 0.5)
    )
    fs = [tuple(reversed(range(8))), tuple(range(24, 32))]
    fs += [(k + i, k + (i + 1) % 8, k + 8 + (i + 1) % 8, k + 8 + i) for k in (0, 8, 16) for i in range(8)]
    w.mesh(vs, fs, col, quad=quad)


def loft(w: CraftWorkshop, rings, col, n=12, quad=CraftWorkshop.MASONRY, smooth=False, phase=0.0, cap_bottom=True, cap_top=True):
    """Solid closed loft from [(x, y, z, rx, ry), ...]."""
    vs = []
    for x, y, z, rx, ry in rings:
        for i in range(n):
            a = TAU * i / n + phase
            vs.append((x + rx * math.cos(a), y + ry * math.sin(a), z))
    fs = []
    if cap_bottom:
        fs.append(tuple(reversed(range(n))))
    for k in range(len(rings) - 1):
        j = k * n
        for i in range(n):
            fs.append((j + i, j + (i + 1) % n, j + n + (i + 1) % n, j + n + i))
    if cap_top:
        fs.append(tuple(range(len(vs) - n, len(vs))))
    w.mesh(vs, fs, col, quad=quad, smooth=smooth)
    if cap_bottom:
        w.smooth[-len(fs)] = False
    if cap_top:
        w.smooth[-1] = False


def cyl(w: CraftWorkshop, x, y, z0, z1, r0, r1=None, col='888888', n=12, quad=CraftWorkshop.MASONRY, smooth=False, phase=0.0):
    if r1 is None:
        r1 = r0
    loft(w, [(x, y, z0, r0, r0), (x, y, z1, r1, r1)], col, n=n, quad=quad, smooth=smooth, phase=phase)


def rod(w: CraftWorkshop, a, b, r, col, r2=None, n=6, quad=CraftWorkshop.WOOD):
    va, vb = Vector(a), Vector(b)
    d = vb - va
    if d.length < 1e-5:
        return
    d.normalize()
    u = d.cross(Vector((1, 0, 0)) if abs(d.x) < 0.8 else Vector((0, 1, 0))).normalized()
    v = d.cross(u)
    rb = r if r2 is None else r2
    vs = [p + (u * math.cos(TAU * i / n) + v * math.sin(TAU * i / n)) * rad for p, rad in ((va, r), (vb, rb)) for i in range(n)]
    fs = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    fs += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    w.mesh(vs, fs, col, quad=quad, smooth=(n >= 10))


def extrude(w: CraftWorkshop, profile, y0, y1, col, quad=CraftWorkshop.MASONRY, swap=False):
    """Closed prism extruded from 2D (x, z) profile along y0..y1 (or along x when swap=True)."""
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(profile, profile[1:] + profile[:1]))
    prof = list(reversed(profile)) if area < 0 else list(profile)
    n = len(prof)
    vs = [(x, y, z) for y in (y0, y1) for x, z in prof]
    fs = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    fs += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    if swap:
        vs = [(y, x, z) for x, y, z in vs]
        fs = [tuple(reversed(f)) for f in fs]
    w.mesh(vs, fs, col, quad=quad)


# ==================== ARCHITECTURAL COMPONENTS ====================

def gable_roof(w: CraftWorkshop, x, y, eave, width, depth, rise, roof_cols, wall_col, trim_col='5a4232',
               along_y=True, overhang=0.22, courses=5):
    """Solid closed gable roof with clean non-coplanar stepped shingle/tile courses, ridge cap & gable infill."""
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    base_roof = pick(roof_cols)
    # Inset gable attic infill by 0.025m so gable faces never coplane with wall tops
    if along_y:
        extrude(w, [(x - width * 0.5 + 0.02, eave + 0.01), (x + width * 0.5 - 0.02, eave + 0.01), (x, eave + rise - 0.03)],
                y - depth * 0.5 + 0.025, y + depth * 0.5 - 0.025, wall_col, quad=CraftWorkshop.MASONRY, swap=False)
    else:
        extrude(w, [(y - depth * 0.5 + 0.02, eave + 0.01), (y + depth * 0.5 - 0.02, eave + 0.01), (y, eave + rise - 0.03)],
                x - width * 0.5 + 0.025, x + width * 0.5 - 0.025, wall_col, quad=CraftWorkshop.MASONRY, swap=True)

    # Clean non-overlapping stepped shingle courses (zero coplanar end-caps or undersides)
    span = hw if along_y else hd
    length = depth + overhang * 2 if along_y else width + overhang * 2
    for side in (-1, 1):
        for i in range(courses):
            t0 = i / courses
            t1 = (i + 1) / courses
            # Slight lip step at each course without overlapping into adjacent courses' end-caps
            u0 = side * (span * (1.0 - t0) + (0.045 if i > 0 else 0.0))
            u1 = side * max(0.05, span * (1.0 - t1))
            z0 = eave + rise * t0 + i * 0.012
            z1 = eave + rise * t1 + i * 0.012
            th = 0.088 + 0.014 * (1.0 - t0)
            col = tint_hex(base_roof, 0.95 + 0.10 * ((i % 3) / 2.0))
            l_inset = i * 0.004
            if along_y:
                prof = [(x + u0, z0 - 0.01), (x + u1, z1 - 0.01), (x + u1, z1 + th), (x + u0, z0 + th)]
                extrude(w, prof, y - length * 0.5 + l_inset, y + length * 0.5 - l_inset, col, quad=CraftWorkshop.ROOF, swap=False)
            else:
                prof = [(y + u0, z0 - 0.01), (y + u1, z1 - 0.01), (y + u1, z1 + th), (y + u0, z0 + th)]
                extrude(w, prof, x - length * 0.5 + l_inset, x + length * 0.5 - l_inset, col, quad=CraftWorkshop.ROOF, swap=True)

    # Ridge beam & gable bargeboards
    ridge_z = eave + rise + courses * 0.012 + 0.08
    if along_y:
        qbox(w, x, y, ridge_z, 0.22, length + 0.08, 0.18, tint_hex(base_roof, 0.90), quad=CraftWorkshop.ROOF)
        for sy in (-1, 1):
            yy = y + sy * (length * 0.5 + 0.02)
            for side in (-1, 1):
                rod(w, (x + side * hw, yy, eave - 0.02), (x, yy, ridge_z - 0.02), 0.065, trim_col, n=4)
    else:
        qbox(w, x, y, ridge_z, length + 0.08, 0.22, 0.18, tint_hex(base_roof, 0.90), quad=CraftWorkshop.ROOF)
        for sx in (-1, 1):
            xx = x + sx * (length * 0.5 + 0.02)
            for side in (-1, 1):
                rod(w, (xx, y + side * hd, eave - 0.02), (xx, y, ridge_z - 0.02), 0.065, trim_col, n=4)


def hip_roof(w: CraftWorkshop, x, y, eave, width, depth, rise, roof_cols, overhang=0.25, courses=4):
    """Solid closed 4-slope hip roof with stepped shingle/tile courses and ridge cap."""
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    rx = max(0.08, hw - min(hw, hd) * 0.78)
    ry = max(0.08, hd - min(hw, hd) * 0.78)
    base_roof = pick(roof_cols)

    for i in range(courses):
        t0 = i / courses
        t1 = (i + 1) / courses
        x0 = hw + (rx - hw) * t0
        y0 = hd + (ry - hd) * t0
        x1 = hw + (rx - hw) * t1
        y1 = hd + (ry - hd) * t1
        z0 = eave + rise * t0 + i * 0.008
        z1 = eave + rise * t1 + i * 0.008
        lip = 0.06 if i > 0 else 0.0
        vs = [
            (x - x0 - lip, y - y0 - lip, z0), (x + x0 + lip, y - y0 - lip, z0),
            (x + x0 + lip, y + y0 + lip, z0), (x - x0 - lip, y + y0 + lip, z0),
            (x - x1, y - y1, z1), (x + x1, y - y1, z1),
            (x + x1, y + y1, z1), (x - x1, y + y1, z1),
        ]
        fs = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        w.mesh(vs, fs, tint_hex(base_roof, 0.95 + 0.10 * ((i % 3) / 2.0)), quad=CraftWorkshop.ROOF)
    qbox(w, x, y, eave + rise + courses * 0.008 + 0.06, rx * 2 + 0.14, ry * 2 + 0.14, 0.14, tint_hex(base_roof, 0.90), quad=CraftWorkshop.ROOF)


def mansard_roof(w: CraftWorkshop, x, y, eave, width, depth, height, roof_cols, trim_col='d4cbb8', overhang=0.16):
    """Steep French/Victorian mansard roof with standing-seam zinc crown deck and stone cornice."""
    qbox(w, x, y, eave + 0.08, width + overhang * 2, depth + overhang * 2, 0.18, trim_col, quad=CraftWorkshop.MASONRY)
    hw, hd = width * 0.5 + overhang * 0.4, depth * 0.5 + overhang * 0.4
    tw, td = width * 0.38, depth * 0.36
    z0, z1 = eave + 0.16, eave + height
    vs = [
        (x - hw, y - hd, z0), (x + hw, y - hd, z0), (x + hw, y + hd, z0), (x - hw, y + hd, z0),
        (x - tw, y - td, z1), (x + tw, y - td, z1), (x + tw, y + td, z1), (x - tw, y + td, z1),
    ]
    rcol = pick(roof_cols)
    # Steep sloped mansard flanks
    w.mesh(vs, [(0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], rcol, quad=CraftWorkshop.ROOF)
    # Recessed weathered zinc top deck (never stark pale slab from aerial camera)
    deck_quad = CraftWorkshop.METAL if w.materials else CraftWorkshop.ROOF
    w.mesh(vs, [(4, 5, 6, 7)], tint_hex(rcol, 0.78), quad=deck_quad)
    # Subtle metal cresting curb
    qbox(w, x, y, z1 + 0.05, tw * 2 + 0.10, td * 2 + 0.10, 0.11, tint_hex(rcol, 0.68), quad=deck_quad)


def sawtooth_roof(w: CraftWorkshop, x, y, eave, width, depth, rise, bays, roof_cols, glass_col='5e7f8c', trim_col='454a4d', along_x=True):
    """Authentic 19th-century north-light sawtooth industrial factory roof with glazed vertical faces."""
    gq = CraftWorkshop.GLASS if w.materials else CraftWorkshop.TRIM
    mq = CraftWorkshop.METAL if w.materials else CraftWorkshop.TRIM
    if along_x:
        step = width / bays
        for i in range(bays):
            x0 = x - width * 0.5 + i * step
            x1 = x0 + step
            # Solid triangular end-caps + sloped opaque roof
            extrude(w, [(x0, eave), (x1, eave), (x0 + step * 0.14, eave + rise)],
                    y - depth * 0.5, y + depth * 0.5, pick(roof_cols), quad=CraftWorkshop.ROOF, swap=False)
            # Glazed north-light vertical monitor strip + iron mullions (cleanly offset from roof slope)
            qbox(w, x0 + step * 0.055, y, eave + rise * 0.48, 0.08, depth - 0.22, rise * 0.84, glass_col, quad=gq)
            for j in range(1, max(2, int(depth / 1.8))):
                yy = y - depth * 0.5 + j * depth / max(2, int(depth / 1.8))
                qbox(w, x0 + step * 0.015, yy, eave + rise * 0.48, 0.09, 0.08, rise * 0.88, trim_col, quad=mq)
    else:
        step = depth / bays
        for i in range(bays):
            y0 = y - depth * 0.5 + i * step
            y1 = y0 + step
            extrude(w, [(y0, eave), (y1, eave), (y0 + step * 0.14, eave + rise)],
                    x - width * 0.5, x + width * 0.5, pick(roof_cols), quad=CraftWorkshop.ROOF, swap=True)
            qbox(w, x, y0 + step * 0.055, eave + rise * 0.48, width - 0.22, 0.08, rise * 0.84, glass_col, quad=gq)


def stepped_gable(w: CraftWorkshop, x, y, eave, width, rise, wall_col, trim_col, steps=5, thickness=0.28, along_y=True):
    """Hanseatic / Dutch stepped brick gable parapet with non-overlapping clean coping tiers."""
    sh = rise / steps
    for i in range(steps):
        frac = i / steps
        sw = width * (1.0 - frac * 0.80)
        zz = eave + (i + 0.5) * sh
        th = thickness - i * 0.008
        if along_y:
            qbox(w, x, y, zz, sw, th, sh - 0.01, wall_col, quad=CraftWorkshop.MASONRY)
            qbox(w, x, y, eave + (i + 1) * sh + 0.035, sw + 0.08, th + 0.07, 0.075, trim_col, quad=CraftWorkshop.TRIM)
        else:
            qbox(w, x, y, zz, th, sw, sh - 0.01, wall_col, quad=CraftWorkshop.MASONRY)
            qbox(w, x, y, eave + (i + 1) * sh + 0.035, th + 0.07, sw + 0.08, 0.075, trim_col, quad=CraftWorkshop.TRIM)


def window_unit(w: CraftWorkshop, x, y, z, width, height, facing='front', glass_col='48636d', frame_col='5b4638',
                sill_col='c8bda8', shutters_col=None, mullion=True, glass_quad=None):
    """Recessed architectural window with zero coplanar overlap across frame, glass, mullions, and shutters."""
    gq = glass_quad if glass_quad is not None else (CraftWorkshop.GLASS if w.materials else CraftWorkshop.TRIM)
    if facing in ('front', 'back'):
        s = -1 if facing == 'front' else 1
        qbox(w, x, y + s * 0.035, z, width + 0.14, 0.07, height + 0.14, frame_col, quad=CraftWorkshop.WOOD)
        qbox(w, x, y + s * 0.075, z, width, 0.03, height, glass_col, quad=gq)
        if mullion:
            qbox(w, x, y + s * 0.100, z, 0.055, 0.028, height - 0.03, frame_col, quad=CraftWorkshop.WOOD)
            qbox(w, x, y + s * 0.118, z, width - 0.03, 0.024, 0.055, frame_col, quad=CraftWorkshop.WOOD)
        qbox(w, x, y + s * 0.115, z - height * 0.54 - 0.02, width + 0.24, 0.17, 0.09, sill_col, quad=CraftWorkshop.TRIM)
        qbox(w, x, y + s * 0.095, z + height * 0.55 + 0.02, width + 0.22, 0.14, 0.10, sill_col, quad=CraftWorkshop.TRIM)
        if shutters_col:
            for side in (-1, 1):
                qbox(w, x + side * (width * 0.5 + 0.09 + width * 0.17), y + s * 0.055, z, width * 0.34, 0.05, height - 0.02, shutters_col, quad=CraftWorkshop.WOOD)
    else:
        s = -1 if facing == 'left' else 1
        qbox(w, x + s * 0.035, y, z, 0.07, width + 0.14, height + 0.14, frame_col, quad=CraftWorkshop.WOOD)
        qbox(w, x + s * 0.075, y, z, 0.03, width, height, glass_col, quad=gq)
        if mullion:
            qbox(w, x + s * 0.100, y, z, 0.028, 0.055, height - 0.03, frame_col, quad=CraftWorkshop.WOOD)
            qbox(w, x + s * 0.118, y, z, 0.024, width - 0.03, 0.055, frame_col, quad=CraftWorkshop.WOOD)
        qbox(w, x + s * 0.115, y, z - height * 0.54 - 0.02, 0.17, width + 0.24, 0.09, sill_col, quad=CraftWorkshop.TRIM)
        qbox(w, x + s * 0.095, y, z + height * 0.55 + 0.02, 0.14, width + 0.22, 0.10, sill_col, quad=CraftWorkshop.TRIM)
        if shutters_col:
            for side in (-1, 1):
                qbox(w, x + s * 0.055, y + side * (width * 0.5 + 0.09 + width * 0.17), z, 0.05, width * 0.34, height - 0.02, shutters_col, quad=CraftWorkshop.WOOD)


def doorway_unit(w: CraftWorkshop, x, y, z0, width, height, facing='front', door_col='4f3b2e',
                 frame_col='c8bda8', stoop=True):
    """Framed architectural entrance door with clean depth separation, lintel, and optional stone stoop."""
    s = -1 if facing == 'front' else 1
    if facing in ('front', 'back'):
        qbox(w, x, y + s * 0.035, z0 + height * 0.5, width + 0.22, 0.09, height + 0.14, frame_col, quad=CraftWorkshop.TRIM)
        qbox(w, x, y + s * 0.088, z0 + height * 0.48, width, 0.04, height - 0.04, door_col, quad=CraftWorkshop.WOOD)
        qbox(w, x, y + s * 0.115, z0 + height + 0.10, width + 0.34, 0.19, 0.13, frame_col, quad=CraftWorkshop.TRIM)
        if stoop:
            qbox(w, x, y + s * 0.26, z0 + 0.09, width + 0.38, 0.42, 0.18, frame_col, quad=CraftWorkshop.MASONRY)
    else:
        s = -1 if facing == 'left' else 1
        qbox(w, x + s * 0.035, y, z0 + height * 0.5, 0.09, width + 0.22, height + 0.14, frame_col, quad=CraftWorkshop.TRIM)
        qbox(w, x + s * 0.088, y, z0 + height * 0.48, 0.04, width, height - 0.04, door_col, quad=CraftWorkshop.WOOD)
        qbox(w, x + s * 0.115, y, z0 + height + 0.10, 0.19, width + 0.34, 0.13, frame_col, quad=CraftWorkshop.TRIM)


def arcade_row(w: CraftWorkshop, x, y, z0, total_w, depth, arch_h, bays, pier_col, backing_col='3d342f', facing='front'):
    """Ground-floor vaulted colonnade/loggia with solid backing wall and chamfered stone piers."""
    s = -1 if facing == 'front' else 1
    step = total_w / bays
    pier_w = max(0.28, step * 0.24)
    # Recessed dark shaded backing wall inside the arcade (prevents hollow look!)
    qbox(w, x, y - s * (depth * 0.35), z0 + arch_h * 0.5, total_w - 0.16, depth * 0.32, arch_h, backing_col, quad=CraftWorkshop.MASONRY)
    for i in range(bays + 1):
        px = x - total_w * 0.5 + i * step
        bbox(w, px, y + s * (depth * 0.36), z0 + arch_h * 0.48, pier_w, pier_w * 1.15, arch_h * 0.96, pier_col, quad=CraftWorkshop.MASONRY, bevel=0.025)
        qbox(w, px, y + s * (depth * 0.36), z0 + 0.14, pier_w + 0.10, pier_w * 1.15 + 0.10, 0.26, pier_col, quad=CraftWorkshop.MASONRY)
    # Upper spandrel beam + keystone accents over each bay
    qbox(w, x, y + s * (depth * 0.36), z0 + arch_h - 0.18, total_w + 0.12, pier_w * 1.15 + 0.08, 0.38, pier_col, quad=CraftWorkshop.MASONRY)
    for i in range(bays):
        bx = x - total_w * 0.5 + (i + 0.5) * step
        # Chamfered arch spandrel haunches
        for side in (-1, 1):
            qbox(w, bx + side * (step * 0.32), y + s * (depth * 0.36), z0 + arch_h - 0.42, step * 0.18, pier_w, 0.26, pier_col, quad=CraftWorkshop.MASONRY)
        qbox(w, bx, y + s * (depth * 0.40), z0 + arch_h - 0.14, 0.20, 0.14, 0.28, tint_hex(pier_col, 1.08), quad=CraftWorkshop.MASONRY)


def chimney_stack(w: CraftWorkshop, x, y, z0, top_z, width=0.68, col='8c503e', cap_col='b8ad99', industrial=False):
    """Brick/stone chimney stack or tapered industrial smokestack with corbelled crown."""
    h = max(0.8, top_z - z0)
    if industrial:
        # Octagonal tapered brick/iron factory chimney on square pedestal
        ped_h = min(h * 0.24, 2.2)
        bbox(w, x, y, z0 + ped_h * 0.5, width * 1.32, width * 1.32, ped_h, col, quad=CraftWorkshop.MASONRY)
        cyl(w, x, y, z0 + ped_h - 0.05, top_z - 0.35, width * 0.56, width * 0.34, col, n=8, quad=CraftWorkshop.MASONRY)
        cyl(w, x, y, top_z - 0.42, top_z, width * 0.44, width * 0.48, cap_col, n=8, quad=CraftWorkshop.MASONRY)
        cyl(w, x, y, top_z - 0.04, top_z + 0.06, width * 0.24, width * 0.24, '2d2926', n=8, quad=CraftWorkshop.TRIM)
    else:
        bbox(w, x, y, z0 + h * 0.5, width, width * 0.92, h, col, quad=CraftWorkshop.MASONRY, bevel=0.025)
        qbox(w, x, y, top_z + 0.07, width + 0.16, width + 0.12, 0.16, cap_col, quad=CraftWorkshop.MASONRY)
        for dx in (-width * 0.22, width * 0.22):
            cyl(w, x + dx, y, top_z + 0.14, top_z + 0.40, 0.10, 0.085, '9c5842', n=6, quad=CraftWorkshop.MASONRY)


def dormer_unit(w: CraftWorkshop, x, y, z, dw, dh, wall_col, roof_cols, glass_col='48636d', facing='front'):
    s = -1 if facing == 'front' else 1
    qbox(w, x, y, z + dh * 0.5, dw, dw * 1.05, dh, wall_col, quad=CraftWorkshop.MASONRY)
    gable_roof(w, x, y, z + dh, dw + 0.10, dw * 1.12, dh * 0.58, roof_cols, wall_col, along_y=True, overhang=0.10, courses=2)
    window_unit(w, x, y + s * (dw * 0.52), z + dh * 0.52, dw * 0.56, dh * 0.60, facing=facing, glass_col=glass_col, mullion=True)


def fit_object_to_envelope(ob, envelope, allow_upscale=False):
    """Scale uniformly inside Three.js [minX, minY, minZ, maxX, maxY, maxZ] footprint (Blender -Y -> Three +Z)."""
    ex0, ey0, ez0, ex1, ey1, ez1 = envelope
    bpy.context.view_layer.update()
    objs = [ob, *ob.children_recursive]
    pts = [o.matrix_world @ v.co for o in objs if o.type == 'MESH' for v in o.data.vertices]
    if not pts:
        return
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    sx = min(ex1 / max(max(xs), 1e-4), -ex0 / max(-min(xs), 1e-4))
    sy = min(ez1 / max(-min(ys), 1e-4), -ez0 / max(max(ys), 1e-4))
    s = min(sx, sy) if allow_upscale else min(1.0, sx, sy)
    min_z = min(zs)
    dz = -min_z * s if abs(min_z) > 0.02 else 0.0
    if abs(s - 1.0) > 1e-5 or abs(dz) > 1e-5:
        for o in objs:
            if o.type == 'MESH':
                for v in o.data.vertices:
                    v.co.x *= s
                    v.co.y *= s
                    v.co.z = v.co.z * s + dz
                o.data.update()


def export_glb(obs, path: Path, compress_gz: bool = False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    tmp_path = path.with_suffix('') if compress_gz and path.suffix == '.gz' else path
    bpy.ops.export_scene.gltf(
        filepath=str(tmp_path),
        use_selection=True,
        export_extras=True,
        export_animations=False,
        export_image_format='JPEG',
        export_image_quality=88,
        export_draco_mesh_compression_enable=True,
        export_draco_position_quantization=14,
        export_draco_color_quantization=10,
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
    )
    if compress_gz:
        data = tmp_path.read_bytes()
        with gzip.open(path, 'wb', compresslevel=9) as fh:
            fh.write(data)
        if tmp_path != path:
            tmp_path.unlink()
