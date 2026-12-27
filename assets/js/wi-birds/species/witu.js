/*
 * WI Birds species: Wild Turkey (WITU), toms and hens.
 *
 * Here all year, now and then. They walk in from the edge of the yard, peck
 * about for spilled corn and acorns, scratch in the leaves and walk out
 * again. In spring a tom fans his tail for a hen, who goes on eating. In
 * summer a hen brings her poults; in fall and winter a few of a sex go
 * around together. When something spooks them (a hawk, or a rustle in the brush
 * pile) they run for it. At dusk they fly up to the oak's big limb over the pond and
 * sleep there till morning.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, WW = Y.WW, GROUND = Y.GROUND, SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN = [[84, 205], [W + 140, W + 248]]; // where they feed, by scene
	var ELBOW = 48; // room between two of them
	var STEPS = ['walk_a', 'walk_b'], STEP = 0.36, SPEED = 28; // 10 px a step: a planted foot stays put
	var RUN = ['run_a', 'run_b', 'run_c', 'run_b'], DASH = 0.09, DASHING = 135; // flat out, both feet off the ground in between
	var BED = ['limb1', 'limb3']; // thick enough, with room above for a tom
	var BEAT = ['up', 'mid', 'down', 'mid'];
	var BODY = 22; // how far the body is above the feet
	var LITTER = ['#8a5a2b', '#a0703a', '#6b4a2c', '#7f9a45'];

	function tom(c) { return c.sex === 'tom'; }
	function bedtime() { return Y.timeOfDay() === 'dusk' || Y.isNight(); }
	function others(c, api) { return api.critters().filter(function (o) { return o !== c && o.def === def && !o.gone; }); }
	function outside(scene) { return scene ? WW + 34 : -34; } // they come and go by the yard's outer edges

	// ---------------------------------------------------------- on the lawn

	function walkTo(c, x, api) {
		c.goal = x;
		if (Math.abs(x - c.x) > 3) c.push(api.walk(x - c.x, SPEED, STEPS, STEP));
		c.push(api.pose('stand', rand(0.3, 0.8)));
	}

	// Somewhere to feed that leaves the others some elbow room. When it's
	// crowded one stays where it is, and a newcomer takes what it can get.
	function goodPlace(c, api) {
		var lawn = LAWN[c.scene], best = null, most = 0;
		var flock = others(c, api).filter(function (o) { return o.y === GROUND && o.scene === c.scene; });
		for (var i = 0; i < 12; i++) {
			var x = rand(lawn[0], lawn[1]);
			var room = flock.reduce(function (least, o) { return Math.min(least, Math.abs(o.goal - x)); }, 999);
			if (room > most) { best = x; most = room; }
		}
		return most >= ELBOW || !c.landed ? best : null;
	}

	function look(c, api) {
		c.push(api.pose('alert', rand(0.8, 1.8)), api.pose('stand', rand(0.4, 1)), api.pose('blink', 0.13), api.pose('stand', rand(0.3, 0.8)));
	}

	function feed(c, api) {
		for (var i = 0, n = Math.floor(rand(3, 8)); i < n; i++) c.push(api.pose('peck_a', rand(0.16, 0.3)), api.pose('peck_b', rand(0.16, 0.3)));
		c.push(api.pose('stand', rand(0.4, 1)));
		if (chance(0.4)) c.push(api.pose('blink', 0.13), api.pose('stand', rand(0.3, 0.8)));
	}

	// two or three kicks at the leaves, then a look at what was under them
	function scratch(c, api) {
		for (var i = 0, n = Math.floor(rand(2, 4)); i < n; i++) c.push(api.pose('scratch', 0.2), api.call(litter(api)), api.pose('scratch', 0.12), api.pose('peck_b', rand(0.15, 0.3)));
		feed(c, api);
	}
	function litter(api) {
		return function (c) {
			for (var i = 0; i < 4; i++) {
				api.particle({
					x: c.x - c.face * rand(12, 18), y: GROUND - rand(1, 4), vx: -c.face * rand(8, 26), vy: -rand(8, 26),
					color: pick(LITTER), floor: GROUND - 1, life: rand(0.6, 1.4)
				});
			}
		};
	}

	function gobble(c, api) {
		c.push(api.pose('stand', 0.4), api.set('says', 'gobble'), api.pose('gobble', 1.1), api.set('says', null), api.pose('stand', rand(0.5, 1)));
	}

	// ------------------------------------------------------------- the strut

	// Fanned out, wings dragging, a small slow step at a time past the hen,
	// with a turn to the front so that she gets the full picture.
	function strut(c, hen, api) {
		var lawn = LAWN[c.scene], side = c.x < hen.x ? -1 : 1, x = hen.x + side * (ELBOW + 14);
		if (x < lawn[0] - 20 || x > lawn[1] + 10) x = hen.x - side * (ELBOW + 14);
		walkTo(c, x, api);
		c.push(api.call(function (b) { b.face = hen.x > b.x ? 1 : -1; }));
		for (var round = 0; round < 2; round++) {
			for (var i = 0, n = Math.floor(rand(4, 7)); i < n; i++) c.push(shuffle(round ? -1 : 1, i % 2 ? 'strut_b' : 'strut_a'));
			c.push(api.pose('strut_a', 0.4), api.pose('strut_front', rand(1.2, 2)), api.pose('strut_blink', 0.14), api.pose('strut_front', rand(0.8, 1.4)), api.pose('strut_a', 0.4));
		}
		gobble(c, api);
		c.push(api.set('errand', null));
	}

	// a strutting step: 2 px on (or back, the second time around)
	function shuffle(way, frame) {
		var moved = false;
		return {
			run: function (c, t) {
				if (!moved) { moved = true; c.x += c.face * 2 * way; }
				c.frame = frame;
				return t >= 0.5;
			}
		};
	}

	// ----------------------------------------------------------- the roost

	// A heavy bird: hard flapping all the way up, a long glide on the way down.
	function flight(tx, feetY) {
		var sx, sy, ty = feetY - BODY, dur, arc;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y - BODY;
				c.face = tx > sx ? 1 : -1;
				var dist = Math.sqrt((tx - sx) * (tx - sx) + (ty - sy) * (ty - sy));
				dur = Math.max(1, dist / 88);
				arc = ty < sy ? 14 : 5;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), e = p * p * (3 - 2 * p), climbing = ty < sy;
				c.x = sx + (tx - sx) * e;
				c.y = sy + (ty - sy) * e - Math.sin(Math.PI * p) * arc;
				if (p > 0.88) {
					c.y += BODY;
					c.frame = 'land';
				} else if (!climbing && p > 0.3) c.frame = 'glide';
				else c.frame = BEAT[Math.floor(t / 0.1) % 4];
				if (p < 1) return false;
				c.y = feetY;
				return true;
			}
		};
	}

	// the limb, if there's a free place and nobody up there who'd mind
	function freeBed(c, api) {
		return BED.filter(function (name) {
			return !api.critters().some(function (o) {
				var at = o !== c && !o.gone && SPOTS[o.spot];
				return at && (o.spot === name || (o.def.fearless && !o.def.broad && near(at, SPOTS[name])));
			});
		})[0];
	}
	function near(a, b) { return Math.abs(a.x - b.x) < 38 && Math.abs(a.y - b.y) < 12; }

	function toBed(c, name, api) {
		var at = SPOTS[name];
		api.claim(c, name);
		c.abed = true;
		c.naps = Math.floor(rand(18, 28));
		// the small birds up there make room
		api.critters().forEach(function (o) { if (o !== c && o.spot && !o.def.broad && near(SPOTS[o.spot], at)) api.scare(o); });
		if (c.y === GROUND) c.push(api.pose('alert', rand(0.6, 1.2)));
		// their feet are a pixel up in the roosting frames
		c.push(flight(at.x, at.y + 1), api.faceTo(1), api.pose('roost', rand(1.5, 3)), api.set('errand', null), api.pose('roost', rand(2, 5)));
	}

	function sleepOn(c, api) {
		c.push(api.pose('sleep', rand(8, 18)));
		if (chance(0.3)) c.push(api.pose('roost', rand(1, 2.5)));
	}

	// morning: down again on a long glide
	function wake(c, api) {
		c.abed = false;
		c.rested = true; // that was the night
		c.scene = 1;
		var x = rand(LAWN[1][0] + 20, LAWN[1][1]);
		c.goal = x;
		c.push(api.pose('roost', rand(0.6, 2)), api.pose('alert', rand(0.6, 1)), api.call(function (b) { api.claim(b, null); }), flight(x, GROUND), api.pose('stand', rand(0.6, 1.2)));
	}

	// ----------------------------------------------------- who comes along

	// By season: a tom with a hen, a hen with her poults, or a few of a kind.
	function bringCompany(c, api) {
		c.settled = true;
		var s = Y.season();
		if (c.abed || others(c, api).length) return;
		if (s === 'summer') {
			if (!tom(c) && !api.full(1) && !bedtime()) c.brood = newBrood(c);
			return;
		}
		if (s === 'spring') { if (chance(0.7)) bring(c, tom(c) ? 'hen' : 'tom', 1, api); return; }
		bring(c, c.sex, Math.floor(rand(0, 3)), api); // toms with toms, hens with hens
	}

	function bring(c, sex, n, api) {
		for (var i = 1; i <= n; i++) {
			if (api.full(-1) || api.countOf(def) >= api.maxOf(def)) return;
			var m = api.spawn(def);
			api.setSex(m, sex);
			enter(m, c.scene, i * ELBOW + rand(0, 12));
			m.settled = true;
			m.visits = c.visits;
		}
	}

	// off stage, ready to walk on
	function enter(c, scene, back) {
		c.scene = scene;
		c.face = scene ? -1 : 1;
		c.x = c.goal = outside(scene) - c.face * (back || 0);
		c.y = GROUND;
	}

	function newBrood(c) {
		var list = [];
		for (var i = 0, n = pick([3, 4, 4]); i < n; i++) list.push({ x: c.x - c.face * (26 + i * 17), face: c.face, t: rand(0, 1), pecks: rand(0.5, 2) });
		return list;
	}

	function decide(c, api) {
		if (!c.settled) bringCompany(c, api);
		if (c.abed) {
			if (bedtime() && c.naps-- > 0) sleepOn(c, api);
			else wake(c, api);
			return;
		}
		var bed = bedtime() && !c.brood && !c.rested && (c.errand === 'bed' || (c.landed && chance(0.5))) && freeBed(c, api);
		if (bed) { toBed(c, bed, api); return; }
		if (c.y !== GROUND) enter(c, Y.view.scene, 0); // no room up there after all: on foot
		if (c.landed && c.visits-- <= 0) { api.leave(c); return; }
		if (tom(c) && c.landed && Y.season() === 'spring') {
			var hen = others(c, api).filter(function (o) { return !tom(o) && o.landed && !o.abed && !o.leaving && o.scene === c.scene; })[0];
			if (hen && (c.errand === 'strut' || (!c.strutted && chance(0.6)))) {
				c.strutted = true;
				hen.visits = Math.max(hen.visits, 4); // not that she cares
				strut(c, hen, api);
				return;
			}
			if (chance(0.15)) gobble(c, api);
		}
		var x = !c.landed || chance(0.45) ? goodPlace(c, api) : null;
		c.landed = true;
		if (x != null) walkTo(c, x, api);
		api.doOne(c, [[4, feed], [1.5, scratch], [1.5, look]]);
	}

	function leave(c, api) {
		if (c.abed) wake(c, api); // down first
		c.push(api.call(function (b) {
			var x = outside(b.scene), way = x > b.x ? 1 : -1;
			if (b.brood) x += way * 90; // all of them out of sight
			b.goal = x;
			b.push(api.pose('alert', 0.6), api.walk(x - b.x, SPEED, STEPS, STEP), api.call(api.gone));
		}));
	}

	// ------------------------------------------------------------- spooked

	// Neck up, "putt!", and off by the way they came, as fast as they can go.
	// Not all at the same moment.
	function bolt(c, api) {
		api.claim(c, null);
		c.errand = null;
		if (c.y !== GROUND) c.push(flight(rand(LAWN[c.scene][0], LAWN[c.scene][1]), GROUND)); // it was on its way down
		c.push(api.set('says', 'putt'), api.pose('spook', rand(0.35, 0.8)), api.set('says', null), dash(outside(c.scene)), api.call(api.gone));
	}

	function dash(x) {
		var sx, dur;
		return {
			start: function (c) {
				if (c.brood) x += (x > c.x ? 1 : -1) * 90; // all of them out of sight
				sx = c.x;
				c.dashing = true;
				c.face = x > sx ? 1 : -1;
				dur = Math.abs(x - sx) / DASHING;
			},
			run: function (c, t) {
				var p = dur ? Math.min(1, t / dur) : 1;
				c.x = c.goal = sx + (x - sx) * p;
				c.frame = RUN[Math.floor(t / DASH) % RUN.length];
				return p >= 1;
			}
		};
	}

	// ----------------------------------------------------------- the poults

	WIB.addAmbience({
		update: function (dt, api) {
			api.critters().forEach(function (c) {
				if (c.def !== def || !c.brood) return;
				api.followOn(c, c.brood, [30, 17], c.dashing ? DASHING : SPEED + 4, dt);
				c.brood.forEach(function (g) {
					if ((g.pecks -= dt) < -0.35) g.pecks = rand(0.3, 2.5);
				});
			});
		}
	});

	// ------------------------------------------------------------ the bird

	var FEET = [32, 58];
	var def = {
		code: 'witu',
		name: 'Wild Turkey',
		url: 'https://www.inaturalist.org/taxa/906-Meleagris-gallopavo',
		sheet: 'witu.png',
		w: 64, h: 58,
		sexes: ['tom', 'hen'],
		// gobble and the strut are blank for the hen; the poults, small ones in
		// the corner of the cell, are only in the first row
		frames: ['stand', 'blink', 'alert', 'walk_a', 'walk_b', 'gobble', 'peck_a', 'peck_b', 'scratch',
			'strut_a', 'strut_b', 'strut_front', 'strut_blink', 'roost', 'sleep', 'up', 'mid', 'down', 'glide', 'land',
			'poult_walk_a', 'poult_walk_b', 'poult_peck', 'spook', 'run_a', 'run_b', 'run_c'],
		// feet on the ground; mid-body in the air
		anchor: {
			stand: FEET, blink: FEET, alert: FEET, walk_a: FEET, walk_b: FEET, gobble: FEET, peck_a: FEET, peck_b: FEET, scratch: FEET,
			strut_a: FEET, strut_b: FEET, strut_front: FEET, strut_blink: FEET, roost: FEET, sleep: FEET,
			spook: FEET, run_a: FEET, run_b: FEET, run_c: FEET,
			up: [32, 46], mid: [32, 44], down: [32, 20], glide: [32, 28], land: [44, 54],
			poult_walk_a: [9, 14], poult_walk_b: [9, 14], poult_peck: [9, 14]
		},
		thumb: 'strut_a',
		kit: 'walker',
		holdStill: function (c) { return c.abed; }, // up on the limb nothing can touch it
		flee: bolt,
		broad: 40,
		layer: -1, // the small ones go in front
		when: { weight: 0.5, byTime: { night: 0.2 }, max: 3 },
		init: function (c) {
			enter(c, Y.view.scene, 0);
			c.visits = Math.floor(rand(6, 11));
			if (!Y.isNight()) return;
			// late to bed: in from the fields
			c.x = WW + 40;
			c.y = -10;
			c.errand = 'bed';
			c.settled = true;
		},
		decide: decide,
		leave: leave,
		drawExtra: function (ctx, c, box, api) {
			if (c.says) Y.spell(ctx, c.says, c.face > 0 ? c.x + 26 : c.x - 25 - c.says.length * 4, c.y - 56, '#5a3420');
			(c.brood || []).forEach(function (g) {
				var frame = g.moving ? (Math.floor(g.t / 0.14) % 2 ? 'poult_walk_b' : 'poult_walk_a') : g.pecks < 0 ? 'poult_peck' : 'poult_walk_a';
				api.drawFrame(ctx, def, frame, g.x, GROUND, g.face);
			});
		},
		still: function (api, make) {
			var a = make();
			if (bedtime()) {
				a.x = SPOTS.limb1.x; a.y = SPOTS.limb1.y + 1; a.frame = 'sleep'; a.face = 1;
				return [a];
			}
			var spring = Y.season() === 'spring';
			if (spring) api.setSex(a, 'tom');
			a.x = W + 200; a.y = GROUND; a.face = 1; a.frame = spring ? 'strut_a' : 'stand';
			return [a];
		}
	};
	WIB.addSpecies(def);

	// -------------------------------------------------------------- scenes

	// One for a scene, called in from the edge if it isn't here yet.
	function cast(sex, api) {
		var c = api.cast(api.species('witu'), function (o) { return (!sex || o.sex === sex) && !o.brood; });
		if (!c) return null;
		if (sex && c.sex !== sex) api.setSex(c, sex);
		c.settled = true; // nobody else comes along
		c.visits = Math.max(c.visits, 5);
		return c;
	}

	WIB.addEvent({
		name: 'A tom struts his stuff',
		critter: 'witu',
		when: { seasons: ['spring'], times: ['dawn', 'day', 'dusk'] },
		every: [300, 700],
		start: function (api) {
			var hen = cast('hen', api), him = hen && cast('tom', api);
			if (!him || hen.abed || him.abed) return { over: true };
			if (!hen.landed) enter(hen, Y.view.scene, 0);
			if (!him.landed) enter(him, hen.scene, ELBOW);
			him.errand = 'strut';
			return { tom: him, t: 0 };
		},
		update: function (s, dt) {
			s.t += dt;
			if (!s.over && s.t > 80) s.tom.errand = null;
			return s.over || s.tom.gone || !s.tom.errand;
		}
	});

	WIB.addEvent({
		name: 'A hen and her poults',
		critter: 'witu',
		when: { seasons: ['summer'], times: ['dawn', 'day'] },
		every: [300, 700],
		start: function (api) {
			var kind = api.species('witu');
			if (!kind || api.countOf(kind) >= api.maxOf(kind) || api.critters().some(function (c) { return c.def === kind && c.brood; })) return { over: true };
			var hen = api.spawn(kind);
			api.setSex(hen, 'hen');
			hen.settled = true;
			hen.brood = newBrood(hen);
			return { hen: hen, t: 0 };
		},
		update: function (s, dt) {
			s.t += dt;
			return s.over || s.hen.gone || s.t > 25;
		}
	});

	// Everything's fine, and then it isn't. By the pond it's something in the
	// brush pile; near the feeder they don't need much of a reason. A tom in the
	// middle of his strut wouldn't notice, and a hen stays with her poults.
	function jumpy(c) { return c.def === def && !c.abed && !c.brood && c.errand !== 'strut' && !c.gone && !c.leaving; }

	// leaves and twigs hop up off the pile
	function rustle(api) {
		var from = W + Y.BRUSH_X;
		for (var i = 0; i < 7; i++) {
			var x = rand(8, 54);
			api.particle({
				x: from + x, y: GROUND - 6 - 18 * Math.sin(x / 62 * Math.PI), vx: rand(-16, 16), vy: -rand(14, 30),
				color: pick(LITTER), w: i % 3 ? 2 : 1, floor: GROUND - 1, life: rand(0.8, 1.4)
			});
		}
	}

	WIB.addEvent({
		name: 'Something spooks the turkeys',
		critter: 'witu',
		when: { times: ['dawn', 'day'] },
		every: [400, 900],
		start: function (api) {
			var c = api.cast(api.species('witu'), jumpy);
			if (!c) return { over: true };
			if (Y.season() === 'summer') c.settled = true; // she left the poults at home
			c.visits = Math.max(c.visits, 3);
			return { bird: c, t: 0, calm: rand(2, 4), rustles: 0 };
		},
		update: function (s, dt, api) {
			s.t += dt;
			if (s.over || !jumpy(s.bird) || s.t > 30) return true;
			// let them get to where they're going, and settle down to eat
			if (!s.bird.landed || Math.abs(s.bird.x - s.bird.goal) > 4) return false;
			if ((s.calm -= dt) > 0) return false;
			var flock = api.critters().filter(function (c) { return jumpy(c) && c.scene === s.bird.scene; });
			if (s.bird.scene === 1 && s.rustles < 3) {
				// they look up at the first one, and wait
				if (!s.rustles++) {
					flock.forEach(function (c) {
						c.clear();
						c.goal = c.x;
						c.push(api.pose('alert', 0.3), api.faceTo(-1), api.pose('alert', 4));
					});
				}
				rustle(api);
				s.calm = rand(0.35, 0.6);
				return false;
			}
			flock.forEach(api.scare);
			return true;
		}
	});

	WIB.addEvent({
		name: 'Turkeys go to bed',
		critter: 'witu',
		scene: 1,
		when: { times: ['dusk'] },
		every: [90, 240],
		start: function (api) {
			var sex = pick(def.sexes), birds = [];
			for (var i = 0; i < 2; i++) {
				var c = cast(null, api);
				if (!c || c.abed || birds.indexOf(c) >= 0) c = api.species('witu') && api.countOf(def) < api.maxOf(def) ? api.spawn(def) : null;
				if (!c) continue;
				c.settled = true;
				if (!c.landed) { api.setSex(c, sex); enter(c, 1, birds.length * ELBOW); }
				birds.push(c);
			}
			return { birds: birds, t: 0 };
		},
		update: function (s, dt) {
			s.t += dt;
			// a bite to eat first, then up they go, one after the other
			s.birds.forEach(function (c, i) { if (s.t > 9 + i * 6 && !c.abed && !c.sent) { c.sent = true; c.errand = 'bed'; } });
			return s.t > 70 || s.birds.every(function (c) { return c.gone || (c.abed && !c.errand); });
		}
	});
})();
