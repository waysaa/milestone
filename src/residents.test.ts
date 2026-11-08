import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const required = ['Idle', 'Walking_A', 'Walking_B', 'Walking_C', 'PickUp', 'Interact', 'Use_Item', 'Sit_Floor_Idle', '1H_Melee_Attack_Chop', '2H_Melee_Idle', '2H_Ranged_Aiming', 'Cheer', 'Lie_Idle', 'Lie_Pose', 'Throw', 'Sit_Chair_Idle', '1H_Ranged_Aiming'];

test('villager models carry complete skinned bodies, embedded textures and the authored activity clips', () => {
  for (const name of ['barbarian', 'rogue']) {
    const bytes = readFileSync(new URL(`../public/models/villagers/${name}.glb`, import.meta.url));
    assert.equal(bytes.readUInt32LE(0), 0x46546c67);
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const jsonLength = bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
    const binaryLength = bytes.readUInt32LE(20 + jsonLength);
    assert.ok(model.skins[0].joints.length > 20);
    assert.ok(model.nodes.filter((node: { skin?: number }) => node.skin !== undefined).length >= 6);
    for (const mesh of model.meshes) for (const primitive of mesh.primitives) {
      const region = model.accessors[primitive.attributes._VILLAGE];
      assert.equal(region.type, 'VEC3');
      assert.equal(region.count, model.accessors[primitive.attributes.POSITION].count);
    }
    for(const node of model.nodes.filter((n:{name?:string;mesh?:number})=>n.name?.endsWith('_Head')&&n.mesh!==undefined)){
      for(const primitive of model.meshes[node.mesh].primitives){const region=model.accessors[primitive.attributes._VILLAGE],view=model.bufferViews[region.bufferView],offset=28+jsonLength+(view.byteOffset??0)+(region.byteOffset??0);let hair=0;for(let i=0;i<region.count;i++){const at=offset+i*(view.byteStride??12);if(bytes.readFloatLE(at+4)>.5)hair++;assert.ok(bytes.readFloatLE(at+8)<.5,'head hair and beard must not inherit clothing color');}assert.ok(hair>100,'a head needs an explicit hair region for silhouette and palette variations');}
    }
    for (const clip of required) assert.ok(model.animations.some((animation: { name: string }) => animation.name === clip), `${name} is missing ${clip}`);
    for (const image of model.images) assert.ok(Number.isInteger(image.bufferView) && !image.uri, 'textures must be embedded');
    for (const buffer of model.buffers) assert.ok(!buffer.uri, 'models must not depend on external files');
    for (const view of model.bufferViews) assert.ok((view.byteOffset ?? 0) + view.byteLength <= binaryLength, 'repacked binary ranges must stay valid');
    for (const animation of model.animations) {
      for (const channel of animation.channels) assert.ok(channel.target.node < model.nodes.length);
      for (const sampler of animation.samplers) assert.ok(model.accessors[sampler.input] && model.accessors[sampler.output]);
    }
  }
});
