/*
 * WI Birds species: Red-headed Woodpecker (RHWO), adult or brown-headed juvenile.
 *
 * An uncommon treat. Unlike the other woodpeckers it catches insects in the
 * air: it sits on a branch, sallies out in a loop, snaps one up and glides
 * back. It carries acorns to the oak and hammers them into cracks in the
 * bark, where they stay for later, takes a seed from the tray, and clings
 * to the suet. Juveniles turn up in summer and fall.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var BARK = ['#6b5a44', '#4f4232', '#8a7458'];
	var SUET = ['#d9c27a', '#c9ad5c'];
	var CLIMB_TOP = 30; // highest point on the trunk it climbs to (yard y)

	// ------------------------------------------------------- the acorn stash

	var STASH_MAX = 6;
	var stash = []; // yard y of each acorn wedged in the trunk's edge

	function drawAcorn(ctx, x, y) {
		ctx.fillStyle = '#6b4a26';
		ctx.fillRect(x, y, 2, 1); // the cap
		ctx.fillStyle = '#c08a48';
		ctx.fillRect(x, y + 1, 2, 2);
	}

	WIB.addAmbience({
		under: function (ctx) {
			ctx.globalAlpha = Y.isNight() ? 0.6 : 1;
			stash.forEach(function (y) { drawAcorn(ctx, SPOTS.trunk.x + 2, y); });
			ctx.globalAlpha = 1;
		}
	});

	// -------------------------------------------------------------- the bird

	function chips(api, colors) {
		return api.call(function (c) {
			api.particle({
				x: c.x + c.face, y: c.y - 9, vx: -c.face * rand(8, 22), vy: rand(-18, -4),
				color: pick(colors || BARK), floor: Y.GROUND - 1, life: rand(0.5, 1)
			});
		});
	}

	function taps(c, api, n, colors) {
		for (var i = 0; i < n; i++) {
			c.push(api.pose('cling_back', rand(0.12, 0.3)), api.pose('cling_tap', 0.09), chips(api, colors), api.pose('cling', rand(0.1, 0.3)));
		}
	}

	function onTrunk(c, api) {
		var y = c.y;
		var stops = Math.floor(rand(2, 4));
		for (var i = 0; i < stops; i++) {
			var dy = Math.min(rand(6, 14), y - CLIMB_TOP);
			if (dy >= 3) {
				c.push(api.climb(-dy, ['cling', 'hitch'], 3), api.pose('cling', rand(0.2, 0.5)));
				y -= dy;
			}
			taps(c, api, Math.floor(rand(2, 5)));
			if (chance(0.4)) c.push(api.pose('blink', 0.12), api.pose('cling', rand(0.3, 0.8)));
		}
	}

	// Climb to a bare stretch of bark and hammer the acorn in.
	function cache(c, api) {
		var dy = Math.round(rand(4, 40)), y = c.y - dy;
		c.push(api.climb(-dy, ['cling_nut'], 3), api.pose('cling_nut', rand(0.4, 0.8)), api.call(function (b) {
			b.nut = false;
			stash = stash.filter(function (a) { return Math.abs(a - (y - 10)) > 3; }); // one per crack
			stash.push(Math.round(y - 10));
			if (stash.length > STASH_MAX) stash.shift(); // the oldest got eaten
		}));
		taps(c, api, Math.floor(rand(5, 9)));
		c.push(api.pose('cling', rand(0.5, 1)), api.pose('blink', 0.12), api.pose('cling', rand(0.3, 0.8)));
	}

	// Out from the branch in a loop after a bug, and back to the same perch.
	function sally(c, api) {
		var home = { x: SPOTS[c.spot].x, y: SPOTS[c.spot].y };
		var dir = c.face, out = rand(32, 55), drop = rand(-14, 18), dur = out / 30;
		var got = chance(0.8);
		c.push(api.pose('perch', rand(0.6, 1.4)), api.call(function (b) {
			b.bug = { x: home.x + dir * (out + 12), y: home.y - 8 + drop };
		}), api.pose('perch', 0.5), {
			run: function (b, t) {
				// a flat ellipse: out along the bottom, back over the top
				var p = Math.min(1, t / dur), a = p * Math.PI * 2;
				b.x = home.x + dir * out * (1 - Math.cos(a)) / 2;
				b.y = home.y + drop * (1 - Math.cos(a)) / 2 + Math.sin(a) * 7;
				b.face = p < 0.5 ? dir : -dir;
				b.frame = p > 0.8 ? 'glide' : Math.floor(t / 0.07) % 2 ? 'down' : 'up';
				if (p >= 0.5 && got) b.bug = null;
				if (p < 1) return false;
				b.x = home.x;
				b.y = home.y;
				b.bug = null;
				b.frame = 'perch';
				return true;
			}
		}, api.pose('perch', rand(0.4, 0.9)), api.pose('perch_blink', 0.12), api.pose('perch', 0.4), api.faceTo(dir));
	}

	function onBranch(c, api) {
		if (c.nut) { c.push(api.pose('perch_nut', rand(0.8, 1.6))); return; }
		// look out over the open yard, not into the trunk
		c.face = SPOTS[c.spot].x < Y.W ? -1 : 1;
		if (!Y.isWinter()) {
			var n = Math.floor(rand(1, 4));
			for (var i = 0; i < n; i++) sally(c, api);
		}
		if (chance(0.5)) c.push(api.pose('front', rand(0.8, 1.6)), api.pose('front_blink', 0.12), api.pose('front', rand(0.4, 1)));
		// found one among the oak's own acorns
		if (Y.seedSeason() && chance(0.6)) c.push(api.call(function (b) { b.nut = true; }), api.pose('perch_nut', rand(0.8, 1.4)));
		else c.push(api.pose('perch', rand(0.5, 1.2)));
	}

	function atTray(c, api) {
		c.face = SPOTS[c.spot].x < Y.FEEDER_X ? 1 : -1;
		var n = Math.floor(rand(2, 4));
		c.push(api.pose('perch', rand(0.4, 0.8)));
		for (var i = 0; i < n; i++) c.push(api.pose('reach', rand(0.2, 0.35)), api.pose('perch', rand(0.4, 0.9)));
		if (chance(0.6)) c.push(api.pose('reach', 0.3), api.call(function (b) { b.nut = true; }), api.pose('perch_nut', rand(0.5, 0.9)));
	}

	function atSuet(c, api) {
		c.push(api.call(function (b) { b.x = SPOTS[b.spot].x + 2 * b.face; }));
		taps(c, api, Math.floor(rand(4, 8)), SUET);
		c.push(api.pose('cling', rand(0.3, 0.6)));
	}

	function placesToGo(c, api, kind) {
		var to = [];
		function add(k, times) {
			if (k === kind || (k === 'tray' && api.groupBusy('feeder', c))) return;
			var spots = api.freeSpots(function (s) { return s.kind === k && !s.roof; });
			for (var i = 0; spots.length && i < times; i++) to.push(pick(spots));
		}
		add('branch', 3);
		add('trunk', 2);
		add('tray', 1);
		add('cling', 1);
		return to;
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;
		if (kind && !c.busy) {
			c.busy = true;
			if (kind === 'trunk') { if (c.nut) cache(c, api); else onTrunk(c, api); }
			else if (kind === 'tray') atTray(c, api);
			else if (kind === 'cling') atSuet(c, api);
			else onBranch(c, api);
			return;
		}
		c.busy = false;
		if (c.nut && kind !== 'trunk') {
			if (!api.isTaken('trunk')) { c.push(api.fly('trunk')); return; }
			c.nut = false; // no room at the oak: ate it instead
		}
		if (c.visits-- > 0) {
			var to = placesToGo(c, api, kind);
			if (to.length) { c.push(api.fly(pick(to))); return; }
		}
		api.leave(c);
	}

	WIB.addSpecies({
		code: 'rhwo',
		name: 'Red-headed Woodpecker',
		url: 'https://www.inaturalist.org/taxa/18204-Melanerpes-erythrocephalus',
		sheet: 'rhwo.png',
		w: 32, h: 30,
		thumb: 'perch',
		sexes: ['a', 'j'], // adult, and the brown-headed juvenile (the sexes look alike)
		frames: ['cling', 'blink', 'cling_back', 'cling_tap', 'hitch', 'cling_nut', 'front', 'front_blink',
			'perch', 'perch_blink', 'perch_nut', 'reach', 'up', 'down', 'glide', 'bound'],
		// clinging frames are anchored where the feet grip the bark
		anchor: {
			cling: [20, 14], blink: [20, 14], cling_back: [20, 14], cling_tap: [20, 14], hitch: [20, 14], cling_nut: [20, 14],
			front: [16, 26], front_blink: [16, 26], perch: [17, 26], perch_blink: [17, 26], perch_nut: [17, 26], reach: [15, 26],
			up: [15, 25], down: [15, 15], glide: [15, 25], bound: [15, 25]
		},
		kit: 'climber',
		flight: {
			frames: ['up', 'down'],
			tucked: 'bound',
			undulate: { period: 0.7, flap: 0.6, amp: 3 }, // steadier than its cousins
			glide: 'glide',
			speed: 110,
			landFrame: function (kind) { return kind === 'branch' || kind === 'tray' ? 'perch' : 'cling'; }
		},
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.3, max: 1 },
		init: function (c) {
			c.frame = 'up';
			c.busy = false;
			c.visits = Math.floor(rand(3, 6));
			var young = Y.season() === 'summer' || Y.season() === 'fall';
			c.row = young && chance(0.3) ? 1 : 0;
			c.sex = c.row ? 'j' : 'a';
		},
		onFlush: function (c) { c.bug = null; },
		decide: decide,
		drawUnder: function (ctx, c) {
			if (!c.bug) return;
			ctx.fillStyle = '#1a1814';
			ctx.fillRect(Math.round(c.bug.x), Math.round(c.bug.y + Math.sin(performance.now() / 90) * 1.5), 1, 1);
		},
		drawExtra: function (ctx, c, box) {
			// the acorn in its bill, in flight
			if (!c.nut || !/^(up|down|glide|bound)$/.test(c.frame)) return;
			drawAcorn(ctx, c.face > 0 ? box.x + 30 : box.x, box.y + (c.frame === 'down' ? 12 : 22));
		},
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.branch0.x; a.y = SPOTS.branch0.y; a.frame = 'perch'; a.face = -1;
			return [a];
		}
	});
})();
