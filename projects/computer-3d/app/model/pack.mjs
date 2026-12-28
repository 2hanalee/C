// GLB를 웹용으로 줄인다. 이름과 계층은 그대로 둔다.
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { PropertyType } from '@gltf-transform/core';
import { dedup, weld, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read('model/.tmp/computer.glb');
doc.setLogger(new Logger(Logger.Verbosity.ERROR));
await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR] }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write('src/assets/computer.glb', doc);
console.log('computer.glb', (statSync('src/assets/computer.glb').size / 1e6).toFixed(2), 'MB');
