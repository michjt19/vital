// rigpose.js — turning a rig's bones in world space (sick-call scene: casescene.js, casebelly.js).
import { THREE } from './render.js';

// Turn a bone by a world-space rotation.
export function turn(bone, delta) {
  bone.parent.updateWorldMatrix(true, false);
  const world = bone.getWorldQuaternion(new THREE.Quaternion()), parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(delta.clone().multiply(world)));
  bone.updateMatrixWorld(true);
}
// Point a bone at its child along the world direction `to`.
export const swing = (cas, bone, child, to) => turn(cas.bones[bone], new THREE.Quaternion().setFromUnitVectors(cas.jointWorld(child).sub(cas.jointWorld(bone)).normalize(), to.clone().normalize()));
