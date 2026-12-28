/*
 * WI Birds species: Brown Creeper (BRCR).
 *
 * Fall through spring. Lands low on the oak and spirals up it: up the left
 * edge, across the bark in front, up the right edge, around the back and out
 * again higher up, probing cracks on the way. Near the top it flutters down
 * to the base and starts over. It hardly shows against the bark, and when a
 * hawk comes over it presses flat with its wings spread and doesn't move.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance;

	var BASE = 112;             // where a climb starts (yard y)
	var LEFT = SPOTS.trunk.x;   // the trunk's left edge
	var FRONT = [LEFT + 6, LEFT + 28]; // the bark it crosses in front

	function rightEdge(y) { return Y.trunkRight(y + Y.OY) - 1; }

	// Creep to (x, y) in quick little hitches.
	function creep(x, y, frames) {
		var sx, sy, n, done;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				n = Math.max(1, Math.round(Math.max(Math.abs(x - sx), Math.abs(y - sy)) / 2));
				done = 0;
			},
			run: function (c, t) {
				done = Math.min(n, Math.floor(t / 0.15));
				c.x = sx + (x - sx) * done / n;
				c.y = sy + (y - sy) * done / n;
				c.frame = frames[(t % 0.15) < 0.07 ? 1 : 0];
				return done >= n;
			}
		};
	}

	function place(api, x, y, face, frame) {
		return api.call(function (c) { c.x = x; c.y = y; c.face = face; c.frame = frame; });
	}

	// Out of sight around the back of the trunk, or into view from there. Its
	// belly is against the bark, so from here its white front shows past the
	// trunk's edge. side: 1 for the right edge.
	var BESIDE = 4, BEHIND = -8; // its middle from the edge: most of it in view, and none
	function slip(y, side, back) {
		var edge = side > 0 ? rightEdge(y) : LEFT, beside = edge + side * BESIDE, behind = edge + side * BEHIND;
		var from = back ? beside : behind, move = creep(back ? behind : beside, y - 4, ['belly', 'belly_step']);
		return {
			start: function (c) {
				c.x = from;
				c.y = y;
				c.face = -side;
				c.hidden = false;
				c.within = side > 0 ? [[edge - 1, -Y.OY, 60, Y.H]] : [[edge - 60, -Y.OY, 62, Y.H]]; // off the trunk
				move.start(c);
			},
			run: function (c, t) {
				if (!move.run(c, t)) return false;
				c.within = null;
				c.hidden = back;
				return true;
			}
		};
	}

	function rest(c, api) {
		if (chance(0.5)) c.push(api.pose('cling_probe', rand(0.25, 0.5)), api.pose('cling', rand(0.2, 0.5)));
		if (chance(0.3)) c.push(api.pose('cling_blink', 0.12), api.pose('cling', rand(0.2, 0.6)));
	}

	// Once around the trunk, from its left edge back to its left edge. It
	// crosses the front either below or above the owl's hollow.
	function loop(c, api, y) {
		var edge = ['cling', 'cling_step'], bark = ['back', 'back_step'];
		c.push(creep(LEFT, y - 4, edge));
		rest(c, api);
		c.push(creep(LEFT, y - 8, edge), place(api, FRONT[0], y - 8, 1, 'back'), creep(FRONT[1], y - 18, bark));
		if (chance(0.5)) c.push(api.pose('back_look', rand(0.4, 0.8)), api.pose('back', 0.2));
		c.push(place(api, rightEdge(y - 18), y - 18, -1, 'cling'), creep(rightEdge(y - 26), y - 26, edge));
		rest(c, api);
		// around the back
		c.push(slip(y - 26, 1, true), api.wait(rand(0.5, 1)), slip(y - 36, -1, false), place(api, LEFT, y - 40, 1, 'cling'));
	}

	function climb(c, api) {
		loop(c, api, BASE);
		var y = BASE - 40;
		c.push(creep(LEFT, y - 8, ['cling', 'cling_step']));
		rest(c, api);
		loop(c, api, y - 8);
		c.push(api.pose('cling', rand(0.4, 0.8)));
	}

	// A hawk! Slip onto the bark in front, clear of the hollow, and flatten.
	function holdStill(c, api) {
		if (c.spot !== 'trunk' || c.def.flight.frames.indexOf(c.frame) >= 0 || c.frame === 'glide' || c.frame === 'tuck') return false;
		if (c.frozenFlat || c.hidden || c.within) return true; // or it's safe behind the trunk
		c.clear();
		c.frozenFlat = true;
		var y = c.y > 78 ? Math.max(c.y, 103) : Math.min(c.y, 56);
		var x = Math.max(FRONT[0] + 6, Math.min(FRONT[1] - 8, c.x));
		c.push(creep(x, y, ['back', 'back_step']), api.pose('freeze', rand(7, 12)), api.pose('back', 0.6), api.pose('back_look', 0.8),
			api.call(function (b) { b.frozenFlat = false; b.climbs = 0; }), api.pose('back', 0.5));
		return true;
	}

	function decide(c, api) {
		if (c.spot === 'trunk') {
			if (!c.up) { c.up = true; climb(c, api); return; }
			c.up = false;
			// down to the bottom of the tree to do it all again
			if (--c.climbs > 0) c.push(api.fly('trunk', null, BASE));
			else api.leave(c);
			return;
		}
		if (!api.isTaken('trunk')) { c.push(api.fly('trunk', null, BASE)); return; }
		// somebody's on the oak: wait on a branch for a turn
		if (c.spot && c.waits-- > 0) {
			c.push(api.pose('perch', rand(1.5, 3)), api.pose('perch_blink', 0.12), api.pose('perch', rand(0.5, 1)));
			return;
		}
		var branches = c.spot ? [] : api.freeSpots(function (s) { return Y.onTree(s) && Y.sceneOf(s.x) === 0; });
		if (branches.length) c.push(api.fly(Y.pick(branches)));
		else api.leave(c);
	}

	WIB.addSpecies({
		code: 'brcr',
		name: 'Brown Creeper',
		url: 'https://www.inaturalist.org/taxa/7458-Certhia-americana',
		sheet: 'brcr.png',
		w: 28, h: 28,
		thumb: 'cling',
		frames: ['cling', 'cling_blink', 'cling_step', 'cling_probe', 'back', 'back_step', 'back_look', 'freeze',
			'perch', 'perch_blink', 'up', 'down', 'glide', 'tuck', 'belly', 'belly_step'],
		// the edge of the trunk for cling; the middle of the bird on the bark for back, freeze and belly
		anchor: {
			cling: [23, 12], cling_blink: [23, 12], cling_step: [23, 12], cling_probe: [23, 12],
			back: [14, 13], back_step: [14, 13], back_look: [14, 13], freeze: [14, 13],
			perch: [14, 28], perch_blink: [14, 28], up: [14, 21], down: [14, 8], glide: [14, 21], tuck: [14, 21],
			belly: [14, 13], belly_step: [14, 13]
		},
		kit: 'climber',
		haunts: 0,
		flight: {
			frames: ['up', 'down'],
			tucked: 'tuck',
			undulate: { period: 0.55, flap: 0.65, amp: 2 },
			glide: 'glide',
			speed: 85,
			landFrame: function (kind) { return kind === 'trunk' ? 'cling' : 'perch'; }
		},
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'], weight: 0.5, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.up = false;
			c.climbs = Math.floor(rand(1, 3)) + 1;
			c.waits = 5;
		},
		holdStill: holdStill,
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = LEFT + 17; a.y = 108; a.frame = 'back'; a.face = 1;
			return [a];
		}
	});
})();
