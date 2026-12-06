"""Resolve coplanar faces before baking masonry, glass and woodwork."""
from collections import defaultdict
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt


def partition_surfaces(vertices, faces):
    """Return faces and their original face indices. Later facade details win ties."""
    planes = defaultdict(list)
    for i, face in enumerate(faces):
        pts = [vertices[j] for j in face]
        # Relative coordinates keep narrow bevels on long blocks on the same
        # double-precision plane, regardless of the distance from the origin.
        q = [tuple(v[k] - pts[0][k] for k in range(3)) for v in pts]
        n = [sum(p[(k+1)%3]*r[(k+2)%3] - p[(k+2)%3]*r[(k+1)%3]
                 for p, r in zip(q[1:], q[2:])) for k in range(3)]
        largest = max(map(abs, n))
        if largest < 1e-12:
            continue
        axis = next(k for k in range(3) if abs(n[k]) >= largest*(1-1e-8))
        # Express each plane as p[axis] = depth - a*p[u] - b*p[v].
        u, v = (axis + 1) % 3, (axis + 2) % 3
        a, b = n[u] / n[axis], n[v] / n[axis]
        offsets = [p[axis] + a*p[u] + b*p[v] for p in pts]
        if max(offsets) - min(offsets) < 1e-5:
            planes[axis, round(a, 5), round(b, 5), round(offsets[0], 5)].append(i)

    replacements = {}
    for (axis, a, b, _), group in planes.items():
        if len(group) < 2:
            continue
        u, v = (axis + 1) % 3, (axis + 2) % 3
        original = vertices[faces[group[0]][0]]
        depth = original[axis] + a*original[u] + b*original[v]
        coords, polygons, signs = [], [], []
        for i in group:
            pts = [Vector((vertices[j][u], vertices[j][v])) for j in faces[i]]
            winding = sum(p.cross(q) for p, q in zip(pts, pts[1:] + pts[:1]))
            indices = list(range(len(coords), len(coords) + len(pts)))
            polygons.append(indices if winding > 0 else indices[::-1])
            signs.append(1 if winding > 0 else -1)
            coords.extend(pts)
        points, _, cells, _, _, owners = delaunay_2d_cdt(coords, [], polygons, 1, 1e-6)
        affected = {j for owners_here in owners if len(owners_here) > 1 for j in owners_here}
        if not affected:
            continue
        for j in affected:
            replacements[group[j]] = []
        index = {}
        for cell, covered in zip(cells, owners):
            if not covered or covered[0] not in affected:
                continue
            # Opposite faces meet inside two abutting solids.
            if min(signs[j] for j in covered) != max(signs[j] for j in covered):
                continue
            j = max(covered)
            corners = []
            for k in cell:
                if k not in index:
                    p = [0., 0., 0.]
                    p[u], p[v] = points[k]
                    p[axis] = depth - a*p[u] - b*p[v]
                    index[k] = len(vertices)
                    vertices.append(tuple(p))
                corners.append(index[k])
            replacements[group[j]].append(tuple(corners if signs[j] > 0 else reversed(corners)))

    result, source = [], []
    for i, face in enumerate(faces):
        pieces = replacements.get(i, [face])
        result.extend(pieces)
        source.extend([i] * len(pieces))
    return result, source
