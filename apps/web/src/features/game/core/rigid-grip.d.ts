import type { Body, PhysicsPoint } from './physics';
export function pinRigidBody(grip: {
  body: Body;
  target: PhysicsPoint;
  local: PhysicsPoint;
  velocity: PhysicsPoint;
}): void;
