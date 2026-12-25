/*
 * WI Birds species: small birds that pass through on migration.
 *
 *   AMRE  American Redstart: spring and fall. Fans its tail and droops its
 *         wings to startle bugs, then darts after one.
 *   BAWW  Black-and-white Warbler: spring and fall. Creeps up and down the
 *         trunk and along the big limb.
 *   YEWA  Yellow Warbler: spring and summer. Picks caterpillars off the oak
 *         leaves, goes after the yard's inchworms (cater.js), and sings.
 *   YRWA  Yellow-rumped Warbler: spring and fall. Flycatches from a branch
 *         and now and then tries the suet.
 *   RCKI  Ruby-crowned Kinglet: spring and fall. Flicks its wings nonstop,
 *         hovers at the leaves, and rarely shows its red crown.
 *   PAWA  Palm Warbler: spring and fall. Works the lawn, pumping its tail.
 *
 * All but the Palm Warbler flit from perch to perch in the oak; each brings
 * its own list of things to do there (acts).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var DAYLIGHT = ['dawn', 'day', 'dusk'];

	// ---------------------------------------------------- things they all do

	function look(c, api) {
		if (chance(0.5)) c.push(api.pose('perch', rand(0.4, 1)), api.pose('perch_blink', 0.12), api.pose('perch', rand(0.2, 0.6)));
		else {
			c.push(api.pose('front', rand(0.5, 1.1)), api.pose('blink', 0.12), api.pose('front', rand(0.2, 0.6)));
			if (c.def.frames.indexOf('look') >= 0) c.push(api.pose('look', rand(0.4, 0.9)));
		}
	}

	function turn(c, api) { c.push(api.faceTo(pick([-1, 1]))); }

	function glean(c, api) {
		turn(c, api);
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('glean', rand(0.18, 0.35)), api.pose('perch', rand(0.2, 0.5)));
	}

	// Face the open yard, not the trunk.
	function faceOut(c) { c.face = SPOTS[c.spot].x < Y.W ? -1 : 1; }

	function flycatch(c, api) {
		faceOut(c);
		api.sally(c, { out: rand(22, 42), drop: rand(-10, 14), catchFrame: 'snap', speed: 32 });
	}

	function sing(c, api) {
		var songs = Math.floor(rand(1, 4));
		for (var i = 0; i < songs; i++) {
			for (var k = 0; k < c.def.song; k++) c.push(api.pose('sing', 0.15), api.pose('perch', 0.06));
			c.push(api.pose('sing', 0.4), api.pose('perch', rand(0.9, 1.8)));
		}
	}

	function drawSong(ctx, c, box) {
		if (c.frame !== 'sing') return;
		var x = c.face > 0 ? box.x + c.def.w : box.x - 2, y = box.y + c.def.h - 16;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(x, y, 2, 1);
		ctx.fillRect(x + c.face * 3, y - 3, 1, 2);
	}

	// ---------------------------------------------------------- the redstart

	function fan(c, api) {
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('fan_a', 0.14), api.pose('fan_b', rand(0.4, 0.8)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) c.push(api.call(function (b) { b.face = -b.face; }), api.pose('fan_a', 0.1), api.pose('fan_b', rand(0.3, 0.6)));
		c.push(api.pose('fan_a', 0.12));
		if (chance(0.7)) flycatch(c, api); // flushed one!
	}

	// ----------------------------------------------- the black-and-white one

	var TRUNK_TOP = 34, TRUNK_LOW = 110;

	// Up the trunk, or head first down it, in no particular order.
	function onTrunk(c, api) {
		var y = c.y, legs = Math.floor(rand(3, 6));
		for (var i = 0; i < legs; i++) {
			var up = y > TRUNK_LOW - 12 ? true : y < TRUNK_TOP + 12 ? false : chance(0.5);
			var dy = up ? -Math.min(rand(8, 20), y - TRUNK_TOP) : Math.min(rand(8, 20), TRUNK_LOW - y);
			c.push(api.climb(dy, up ? ['cling', 'cling_step'] : ['trunk', 'trunk_step'], 3), api.pose(up ? 'cling' : 'trunk', rand(0.2, 0.5)));
			y += dy;
			if (chance(0.6)) probe(c, api, up ? 'cling' : 'trunk');
		}
	}

	// A peck or two at the bark, head up (cling) or head down (trunk).
	function probe(c, api, way) {
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(api.pose(way + '_back', 0.12), api.pose(way + '_peck', 0.12), api.chips(chance(0.4) ? 1 : 0, api.BARK, 1, way === 'cling' ? 5 : -5));
		}
		c.push(api.pose(way, rand(0.3, 0.6)));
	}

	// Along the top of the big low branch, following its bends.
	function alongLimb(c, api) {
		if (!/^branch/.test(c.spot)) { glean(c, api); return; }
		var home = SPOTS[c.spot].x, x = c.x, n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			var to = home + Math.round(rand(-9, 9));
			if (Math.abs(to - x) < 4) continue;
			c.push(shuffle(x, to), api.pose('glean', rand(0.2, 0.4)), api.pose('perch', rand(0.2, 0.4)));
			x = to;
		}
	}

	function shuffle(from, to) {
		return {
			start: function (c) { c.face = to > from ? 1 : -1; },
			run: function (c, t) {
				var gone = Math.min(Math.abs(to - from), Math.floor(t / 0.13) * 2);
				c.x = from + c.face * gone;
				c.y = Y.branchTop(c.x - Y.OX);
				c.frame = (t % 0.26) < 0.13 ? 'perch' : 'glean';
				return gone >= Math.abs(to - from);
			}
		};
	}

	// ----------------------------------------------------- the yellow warbler

	function caterpillar(c, api) {
		turn(c, api);
		c.push(api.pose('perch', rand(0.3, 0.6)), api.pose('reach_up', rand(0.4, 0.7)), api.pose('perch', 0.2), api.pose('reach_up', rand(0.3, 0.6)));
		if (chance(0.6)) c.push(api.pose('caterpillar', rand(0.9, 1.6)), api.pose('glean', 0.15), api.pose('caterpillar', 0.4), api.pose('perch', rand(0.4, 0.8)));
	}

	// An inchworm looping along a limb: land behind it, lean over, gulp.
	function goWorm(c, api) {
		var w = api.critters().filter(function (o) {
			return o.def.code === 'cater' && !o.gone && !o.prey && !o.leaving && o.exposed && !o.dangling;
		})[0];
		if (!w || !chance(0.5)) return false;
		var dir = c.x < w.x ? 1 : -1, x = w.x - dir * 13;
		w.prey = true;
		w.frozen = 12; // stays put; goes about its day if the bird never comes
		c.push(api.fly(null, x, x < Y.W ? Y.branchTop(x - Y.OX) : w.y), api.faceTo(dir), api.pose('perch', rand(0.3, 0.5)), api.pose('glean', 0.18),
			api.call(function (b) {
				if (w.gone) return; // too late
				api.gone(w);
				b.push(api.pose('caterpillar', rand(0.9, 1.4)));
				for (var i = 0; i < 3; i++) b.push(api.pose('glean', 0.13), api.pose('caterpillar', rand(0.15, 0.3)));
				b.push(api.pose('reach_up', 0.4), api.pose('perch', 0.4), api.pose('perch_blink', 0.12), api.pose('perch', 0.4));
			}));
		return true;
	}

	// ------------------------------------------------------- the yellow-rump

	function atSuet(c, api) {
		api.peckSuet(c, Math.floor(rand(4, 8)), 'cling_peck', 6);
		c.push(api.pose('cling', rand(0.3, 0.6)));
	}

	// ---------------------------------------------------------- the kinglet

	function flick(c, api) {
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			if (chance(0.3)) turn(c, api);
			c.push(api.pose('perch', rand(0.15, 0.6)), api.pose('flick', 0.08), api.pose('perch', 0.07), api.pose('flick', 0.08));
		}
		c.push(api.pose('perch', rand(0.1, 0.3)));
	}

	function kingletGlean(c, api) { glean(c, api); flick(c, api); }

	// Up off the twig to hang in the air by a leaf, then round and back to it.
	function hover(c, api) {
		var home = { x: c.x, y: c.y }, dir = pick([-1, 1]), dx = dir * rand(9, 16), dy = -rand(17, 24), hold = rand(0.9, 1.7);
		c.push(api.faceTo(dir), {
			run: function (b, t) {
				var p = Math.min(1, t / 0.35);
				// the hover frames are centered on the body, hence the -9
				b.x = home.x + dx * p;
				b.y = home.y - 9 + (dy + 9) * p + (p === 1 ? Math.sin(t * 9) : 0);
				b.frame = Math.floor(t / 0.05) % 2 ? 'hover_b' : 'hover_a';
				return t >= hold + 0.35;
			}
		}, swoopBack(home, dir));
		flick(c, api);
	}

	// On past the leaf in a wide curve and in to the twig from that side,
	// always facing the way it's going.
	function swoopBack(home, dir) {
		var DUR = 0.8, from;
		// a Bezier curve through the air: out ahead, then level with the twig
		function at(a, b, c, d, p) { var q = 1 - p; return q * q * q * a + 3 * q * q * p * b + 3 * q * p * p * c + p * p * p * d; }
		return {
			start: function (b) { from = { x: b.x, y: b.y }; },
			run: function (b, t) {
				var p = Math.min(1, t / DUR), x = at(from.x, from.x + dir * 24, home.x + dir * 30, home.x, p);
				if (x !== b.x) b.face = x > b.x ? 1 : -1;
				b.x = x;
				b.y = at(from.y, from.y - 4, home.y - 2, home.y, p);
				b.frame = p > 0.75 ? 'glide' : p > 0.4 && p < 0.55 ? 'tuck' : Math.floor(t / 0.06) % 2 ? 'down' : 'up';
				if (p < 1) return false;
				b.frame = 'perch';
				return true;
			}
		};
	}

	function flare(c, api) {
		c.push(api.pose('perch', 0.3), api.pose('flare', rand(0.6, 1.1)), api.pose('front_flare', rand(0.8, 1.5)), api.pose('front', 0.4));
	}

	// ------------------------------------------------------ flitting around

	function spotsFor(c, api, kind) {
		return api.freeSpots(function (s) { return s.kind === kind && !s.roof; });
	}

	function nextSpot(c, api) {
		var to = [], places = c.def.places;
		Object.keys(places).forEach(function (kind) {
			// the suet and trunk are one stop, not somewhere to go straight back to
			if (kind !== 'branch' && c.spot && SPOTS[c.spot].kind === kind) return;
			if (!chance(places[kind])) return;
			to = to.concat(spotsFor(c, api, kind).slice(0, kind === 'branch' ? 9 : 1));
		});
		return to.length ? pick(to) : null;
	}

	function flit(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;
		if (c.def.code === 'yewa' && goWorm(c, api)) return;
		if (kind && !c.busy) {
			c.busy = true;
			if (kind === 'trunk') onTrunk(c, api);
			else if (kind === 'cling') atSuet(c, api);
			else {
				var n = Math.floor(rand(2, 4));
				for (var i = 0; i < n; i++) act(c, api);
			}
			return;
		}
		c.busy = false;
		if (c.visits-- > 0) {
			var to = nextSpot(c, api);
			if (to) { c.push(api.fly(to)); return; }
		}
		api.leave(c);
	}

	// One of the bird's own acts, by weight: [[weight, fn], ...].
	function act(c, api) {
		var acts = c.def.acts, r = Math.random() * acts.reduce(function (s, a) { return s + a[0]; }, 0);
		for (var i = 0; i < acts.length; i++) {
			r -= acts[i][0];
			if (r <= 0) { acts[i][1](c, api); return; }
		}
	}

	// ----------------------------------------------------- the palm warbler

	var LAWN = [[Y.OX + 20, Y.OX + 178], Y.FEED[1]]; // open grass in each scene

	// The tail never stops, about three beats a second.
	function pump(secs) {
		var beat = ['perch', 'pump_down', 'perch', 'pump_up'];
		return { run: function (c, t) { c.frame = beat[Math.floor(t / 0.085) % 4]; return t >= secs; } };
	}

	var HOP = { crouch: 'pump_down', air: 'hop_air', stand: 'perch' };

	function onLawn(c, api) {
		if (!c.landed) {
			c.landed = true;
			c.lawn = LAWN[Y.view.scene] || LAWN[0];
			c.push(api.fly(null, rand(c.lawn[0], c.lawn[1]), Y.GROUND), pump(rand(0.5, 1)));
			return;
		}
		if (c.visits-- <= 0) { api.leave(c); return; }
		var x = c.x, rounds = Math.floor(rand(3, 6));
		for (var i = 0; i < rounds; i++) {
			var dir = pick([-1, 1]), hops = Math.floor(rand(1, 5));
			for (var h = 0; h < hops; h++) {
				var dx = dir * Math.floor(rand(5, 9));
				if (x + dx < c.lawn[0] || x + dx > c.lawn[1]) { dir = -dir; dx = -dx; }
				x += dx;
				c.push(api.hop(dx, HOP));
			}
			c.push(pump(rand(0.4, 1)));
			if (chance(0.7)) c.push(api.pose('peck', 0.16), pump(rand(0.3, 0.6)));
			if (chance(0.3)) c.push(api.pose('peck', 0.16), pump(rand(0.3, 0.6)));
			if (chance(0.2)) c.push(api.pose('front', rand(0.4, 0.9)), api.pose('blink', 0.12), api.pose('front', 0.3), pump(rand(0.3, 0.8)));
		}
	}

	// ------------------------------------------------------------- the birds

	// What they have in common; o fills in the rest. Frames not in o.anchor
	// stand on their feet at the bottom middle of the frame.
	function add(o) {
		var anchor = {}, h = o.h;
		o.frames.forEach(function (f) {
			anchor[f] = /^(up|glide|tuck|snap)$/.test(f) ? [14, h - 7] : f === 'down' ? [14, 8] : o.grip && o.grip[f] || [14, h];
		});
		var def = {
			sheet: o.code + '.png',
			w: 28,
			anchor: anchor,
			thumb: 'perch',
			kit: 'flier',
			flight: {
				frames: ['up', 'down'],
				tucked: 'tuck',
				undulate: { period: 0.5, flap: 0.6, amp: 2 },
				glide: 'glide',
				flareToGround: true,
				speed: 95,
				landFrame: function (kind) { return kind === 'trunk' || kind === 'cling' ? 'cling' : 'perch'; }
			},
			init: function (c) {
				c.frame = 'up';
				c.busy = false;
				c.landed = false;
				c.visits = Math.floor(rand(3, 6));
				if (o.dress) {
					c.row = o.dress();
					c.sex = o.sexes[c.row];
				}
			},
			decide: flit,
			drawExtra: drawSong,
			still: function (api, make) {
				if (!o.stillAt) return [];
				var a = make();
				a.x = SPOTS[o.stillAt].x; a.y = SPOTS[o.stillAt].y; a.frame = 'perch'; a.face = o.stillAt === 'limb0' ? 1 : -1;
				return [a];
			}
		};
		Object.keys(o).forEach(function (k) { if (k !== 'grip') def[k] = o[k]; });
		WIB.addSpecies(def);
	}

	add({
		code: 'amre',
		name: 'American Redstart',
		url: 'https://www.inaturalist.org/taxa/10247-Setophaga-ruticilla',
		h: 24,
		sexes: ['male', 'female'], // young males in fall look like females
		frames: ['front', 'blink', 'perch', 'perch_blink', 'fan_a', 'fan_b', 'up', 'down', 'glide', 'tuck', 'snap'],
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.4, max: 3 },
		places: { branch: 1 },
		acts: [[3, fan], [1, look], [1, flycatch]],
		stillAt: 'limb0'
	});

	add({
		code: 'baww',
		name: 'Black-and-white Warbler',
		url: 'https://www.inaturalist.org/taxa/10286-Mniotilta-varia',
		h: 28,
		sexes: ['male', 'female'],
		frames: ['front', 'blink', 'look', 'perch', 'perch_blink', 'glean', 'sing', 'cling', 'cling_step', 'cling_peck', 'trunk', 'trunk_step',
			'up', 'down', 'glide', 'tuck', 'cling_back', 'trunk_back', 'trunk_peck'],
		// where the feet grip the bark
		grip: {
			cling: [22, 10], cling_step: [22, 10], cling_back: [22, 10], cling_peck: [22, 10],
			trunk: [22, 17], trunk_step: [22, 17], trunk_back: [22, 17], trunk_peck: [22, 17]
		},
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.4, max: 3 },
		haunts: 0,
		places: { branch: 0.5, trunk: 1 },
		song: 6,
		acts: [[4, alongLimb], [1, look], [1, function (c, api) { if (Y.season() === 'spring') sing(c, api); else look(c, api); }]]
	});

	add({
		code: 'yewa',
		name: 'Yellow Warbler',
		url: 'https://www.inaturalist.org/taxa/1188207-Setophaga-aestiva',
		h: 24,
		sexes: ['male', 'female'],
		frames: ['front', 'blink', 'look', 'perch', 'perch_blink', 'sing', 'glean', 'reach_up', 'caterpillar', 'up', 'down', 'glide', 'tuck'],
		when: { seasons: ['spring', 'summer'], times: DAYLIGHT, weight: 0.7, max: 3 },
		places: { branch: 1 },
		song: 5, // sweet sweet sweet I'm so sweet
		acts: [[3, caterpillar], [2, glean], [1, look], [2, function (c, api) { if (c.sex === 'male') sing(c, api); else glean(c, api); }]],
		stillAt: 'limb2'
	});

	add({
		code: 'yrwa',
		name: 'Yellow-rumped Warbler',
		url: 'https://www.inaturalist.org/taxa/145245-Setophaga-coronata',
		h: 28,
		sexes: ['spring male', 'female or fall'],
		dress: function () { return Y.season() === 'spring' && chance(0.6) ? 0 : 1; },
		frames: ['front', 'blink', 'look', 'perch', 'perch_blink', 'glean', 'cling', 'cling_peck', 'up', 'down', 'glide', 'tuck', 'snap', 'cling_back'],
		grip: { cling: [23, 11], cling_back: [23, 11], cling_peck: [23, 11] },
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.7, max: 3 },
		places: { branch: 1, cling: 0.35 },
		acts: [[3, flycatch], [2, glean], [1, look]]
	});

	add({
		code: 'rcki',
		name: 'Ruby-crowned Kinglet',
		url: 'https://www.inaturalist.org/taxa/1289388-Corthylio-calendula',
		h: 24,
		frames: ['front', 'blink', 'front_flare', 'perch', 'perch_blink', 'flare', 'flick', 'glean', 'hover_a', 'hover_b', 'up', 'down', 'glide', 'tuck'],
		grip: { hover_a: [16, 14], hover_b: [16, 14] },
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.5, max: 3 },
		places: { branch: 1 },
		acts: [[3, hover], [3, kingletGlean], [2, flick], [0.6, look], [0.5, flare]]
	});

	add({
		code: 'pawa',
		name: 'Palm Warbler',
		url: 'https://www.inaturalist.org/taxa/145242-Setophaga-palmarum',
		h: 24,
		sexes: ['spring', 'fall'], // plumages, not sexes
		dress: function () { return Y.season() === 'fall' ? 1 : 0; },
		frames: ['front', 'blink', 'perch', 'perch_blink', 'pump_up', 'pump_down', 'peck', 'hop_air', 'up', 'down', 'glide', 'tuck'],
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.6, max: 3 },
		decide: onLawn
	});
})();
