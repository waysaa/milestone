import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {Ray, Vector3} from 'three';

test('exported school, flats, station and powerhouse walls have one face at the cladding depth', async () => {
  const bytes = gunzipSync(readFileSync(new URL('./industrial-regions.glb.gz', import.meta.url)));
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  const document = JSON.parse(bytes.subarray(20, jsonEnd));
  const source = readFileSync(new URL(import.meta.resolve('three/addons/libs/draco/gltf/draco_decoder.js')), 'utf8');
  const draco = await runInNewContext(source + ';DracoDecoderModule', {console, setTimeout, clearTimeout})();
  const decoder = new draco.Decoder();
  const positions = new draco.DracoFloat32Array();
  const indices = new draco.DracoInt32Array();
  // Sample the interior of each original overlap, away from window frames and triangle edges.
  const walls = [
    ['IW_bel_civic_a', 0, 7.6, -0.73],
    ['IW_ruh_flats_a', 0, 7.3, 0.17],
    ['IW_pen_station', 2, -4.8, -7.13],
    ['IW_lan_power', 0, 11, 4.37],
  ];
  try {
    for (const [name, axis, depth, along] of walls) {
      const origin = new Vector3(along, 3.37, along);
      origin.setComponent(axis, depth + 1);
      const ray = new Ray(origin, new Vector3().setComponent(axis, -1));
      const hit = new Vector3();
      let layers = 0;
      for (const primitive of document.meshes.find(m => m.name === name).primitives) {
        const mesh = new draco.Mesh();
        try {
          const ext = primitive.extensions.KHR_draco_mesh_compression;
          const view = document.bufferViews[ext.bufferView];
          const start = jsonEnd + 8 + (view.byteOffset ?? 0);
          assert.ok(decoder.DecodeArrayToMesh(bytes.subarray(start, start + view.byteLength), view.byteLength, mesh).ok());
          const attribute = decoder.GetAttributeByUniqueId(mesh, ext.attributes.POSITION);
          decoder.GetAttributeFloatForAllPoints(mesh, attribute, positions);
          const points = Array.from({length: mesh.num_points()}, (_, i) =>
            new Vector3(positions.GetValue(3*i), positions.GetValue(3*i+1), positions.GetValue(3*i+2)));
          for (let i = 0; i < mesh.num_faces(); i++) {
            decoder.GetFaceFromMesh(mesh, i, indices);
            const [a, b, c] = [0, 1, 2].map(j => points[indices.GetValue(j)]);
            if (ray.intersectTriangle(a, b, c, false, hit) && Math.abs(hit.getComponent(axis) - depth) < 0.003) layers++;
          }
        } finally {
          draco.destroy(mesh);
        }
      }
      assert.equal(layers, 1, name);
    }
  } finally {
    for (const obj of [indices, positions, decoder]) draco.destroy(obj);
  }
});
