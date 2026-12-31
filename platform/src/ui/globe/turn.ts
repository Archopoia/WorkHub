/**
 * How the ball lies in front of us.
 *
 * The land has its own three directions: x to the east, y to the north and z straight up out of the
 * hub. The view has x to the right, y up and z towards whoever looks. A `Turn` takes the first to
 * the second. It is a unit quaternion, because those can be nudged, limited and blended without
 * ever bending the ball.
 */
export type Turn = readonly [x: number, y: number, z: number, w: number]

/** A direction, or a turn written as an axis whose length is the angle in radians. */
export type Triple = readonly [x: number, y: number, z: number]

/** First `b`, then `a`. */
export function after(a: Turn, b: Turn): Turn {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return unit([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
}

/** The turn about an axis, by as many radians as the axis is long. */
export function by([x, y, z]: Triple): Turn {
  const angle = Math.hypot(x, y, z)
  if (angle < 1e-9) return [0, 0, 0, 1]
  const s = Math.sin(angle / 2) / angle
  return [x * s, y * s, z * s, Math.cos(angle / 2)]
}

/** What leads from one turn to another, the short way round. */
export function from(a: Turn, b: Turn): Triple {
  const [x, y, z, w] = after(b, [-a[0], -a[1], -a[2], a[3]])
  const sign = w < 0 ? -1 : 1
  const s = Math.hypot(x, y, z)
  if (s < 1e-9) return [0, 0, 0]
  const angle = (2 * Math.atan2(s, w * sign) * sign) / s
  return [x * angle, y * angle, z * angle]
}

/** The land with one compass bearing (radians, clockwise from north) pointing up, and the hub lifted above the middle by an angle. */
export function lying(bearing: number, lift: number): Turn {
  return after(by([-lift, 0, 0]), by([0, 0, bearing]))
}

/** The three rows of a turn, for turning many points at once. */
export function rows([x, y, z, w]: Turn): Float64Array {
  return Float64Array.of(
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  )
}

/** Where the hub lies, seen from the middle of the ball. */
export function hub([x, y, z, w]: Turn): Triple {
  return [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
}

/**
 * Keeps the hub in sight. The far side of the ball is empty desert, so the further the hub is pushed
 * beyond `free`, the harder it gets, and `most` is never passed. All angles in radians.
 */
export function kept(turn: Turn, free: number, most: number): Turn {
  const [x, y, z] = hub(turn)
  const away = Math.acos(Math.max(-1, Math.min(1, z)))
  if (away <= free) return turn
  const room = most - free
  const allowed = room > 0 ? free + room * (1 - Math.exp((free - away) / room)) : free
  const side = Math.hypot(x, y) || 1
  // Back towards the middle, about the axis that lies across the way to the hub.
  return after(by([(y / side) * (away - allowed), (-x / side) * (away - allowed), 0]), turn)
}

/**
 * The turn that carries what is under one finger position to another. Places are counted in radii
 * from the middle. Near the rim and outside, the ball is thought to flatten out into a wide skirt:
 * there a small movement would otherwise throw it round.
 */
export function pulled(a: readonly [number, number], b: readonly [number, number]): Turn {
  const [ax, ay, az] = touched(a)
  const [bx, by_, bz] = touched(b)
  const cross: Triple = [ay * bz - az * by_, az * bx - ax * bz, ax * by_ - ay * bx]
  const s = Math.hypot(...cross)
  if (s < 1e-9) return [0, 0, 0, 1]
  const angle = Math.atan2(s, ax * bx + ay * by_ + az * bz) / s
  return by([cross[0] * angle, cross[1] * angle, cross[2] * angle])
}

function touched([x, y]: readonly [number, number]): Triple {
  const d2 = x * x + y * y
  const z = d2 < 0.5 ? Math.sqrt(1 - d2) : 0.5 / Math.sqrt(d2)
  const long = Math.hypot(x, y, z)
  return [x / long, y / long, z / long]
}

function unit([x, y, z, w]: Turn): Turn {
  const long = Math.hypot(x, y, z, w)
  return [x / long, y / long, z / long, w / long]
}
