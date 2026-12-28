"""What Caladen's two maps are built with: a wall's frame, and a mesh that knows which side of which house it belongs to.
`fold` is (side, house, 1): 1 north, 2 east, 3 south, 4 west; what stands over the parapet on a side leaves when it faces the eye (works.ts)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'caldera'))
import hew
from hew import *

FLOOR = 3.07  # the houses stand on level 6; their boards lie a finger over the ground
nz = lambda x, y, z=0., s=5, o=3: fbm(float(x), float(y), float(z), s, 0, o, False)
CHAR = (.62, .55, .50)


class Wall:
    """A frame along a wall: u along it, v up from the floor, w out of the house."""
    def __init__(self, a, b, y=FLOOR):
        self.a = np.array((a[0], y, a[1]), float); d = np.array((b[0] - a[0], 0, b[1] - a[1]), float); self.L = float(np.linalg.norm(d)); self.d = d / self.L; self.n = np.cross(self.d, UP); self.B = np.array((self.d, UP, self.n))
    def at(self, u, v, w=0.): return self.a + np.multiply.outer(u, self.d) + np.multiply.outer(v, UP) + np.multiply.outer(w, self.n)


class House(Hew):
    def __init__(self, seed): super().__init__(seed); self.house, self.glow = 0, []

    def side(self, s): self.fold = (s, self.house, 1) if s else None
