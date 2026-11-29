// BRIDGEWORKS — vehicles.js: the rolling loads. The gap level's cart is a
// 500 kg two-axle runabout (see physics.js makeCart); the heavy haul is a
// 1,200 kg three-axle truck — longer wheelbase, ~2.5× the Matter mass, so
// every bridge that held the cart gets re-tested by the truck.
export function makeTruck(sim, x, y) {
  const M = window.Matter;
  const { Bodies, Composite, Constraint } = M;
  // Body 150×40 at density 0.005 ≈ 30 mass; three wheels ≈ 13.5 more.
  const body = Bodies.rectangle(x, y, 150, 40, { density: 0.005, friction: 0.3, label: 'truck' });
  const wheels = [-52, 0, 52].map((dx) =>
    Bodies.circle(x + dx, y + 24, 19, { density: 0.004, friction: 0.8 }));
  const cons = wheels.map((w, i) =>
    Constraint.create({ bodyA: body, pointA: { x: [-52, 0, 52][i], y: 18 }, bodyB: w, stiffness: 0.9, length: 0 }));
  Composite.add(sim.engine.world, [body, ...wheels, ...cons]);
  sim.truck = { body, wheels, cons };
  return sim.truck;
}
