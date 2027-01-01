/*
 * WI Birds species: Baltimore Oriole (BAOR), male and female.
 *
 * Back from Central America in May. While orioles are about there's a feeder
 * by the pond with half an orange and a cup of grape jelly: they reach for
 * the jelly and gape inside the fruit. He sings from the oak and bows to
 * her. She weaves the hanging nest on the leafy bough over the pond all by
 * herself, a strand of dry grass at a time. In summer there are chicks in it,
 * and both parents bring caterpillars. The empty nest hangs on through fall.
 * (No nest while Y.nest.up is off, and nothing about it either.)
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var W = Y.W, GROUND = Y.GROUND, SPOTS = Y.SPOTS, NEST = Y.nest;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var DONE = 2, CHICKS = 3; // looks of the nest; before that it's still being built
	var GRASS = [W + 204, W + 250]; // where she looks for something to weave with
	var AT_NEST = { x: SPOTS.nest.x - 8, y: SPOTS.nest.y + 4 }; // further down the limb, to pass food in at the top
	var MEALS = 3; // it takes this many to pick an orange over
	// where a pair sits for his bows, 35 px apart
	var STAGE = [
		{ hers: 'branch2', his: 'branch0', x: SPOTS.branch2.x - 35, y: Y.branchTop(SPOTS.branch2.x - 35 - Y.OX) },
		{ hers: 'limb2', his: 'limb1', x: SPOTS.limb2.x - 35, y: SPOTS.limb1.y }
	];
	// bill tip in sprite pixels (facing right), for what it carries in flight
	var BILL = { up: [30, 20], mid: [30, 18], down: [30, 10], glide: [30, 15], tuck: [30, 15], land: [31, 11] };
	var JUICE = ['#ffa726', '#ffc04d'];

	function male(c) { return c.sex === 'male'; }
	function spring() { return Y.season() === 'spring'; }

	// --------------------------------------------------------- in the oak

	function look(c, api) {
		c.push(api.pose('front', rand(0.6, 1.4)), api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.8)), api.pose('perch', rand(0.3, 0.8)));
	}

	// a few clear, flutelike whistles
	function sing(c, api) {
		for (var i = 0, songs = Math.floor(rand(2, 4)); i < songs; i++) {
			for (var k = 0, n = Math.floor(rand(3, 7)); k < n; k++) c.push(api.pose('sing_a', rand(0.1, 0.18)), api.pose('sing_b', rand(0.14, 0.26)));
			c.push(api.pose('perch', rand(0.8, 1.8)));
		}
	}

	// upside down after whatever is under the leaves
	function hang(c, api) {
		if (SPOTS[c.spot].under) api.hangUnder(c, rand(1.4, 2.8));
		else look(c, api);
	}

	function catchCaterpillar(c, api) {
		c.push(api.faceTo(pick([-1, 1])), api.pose('perch', rand(0.3, 0.6)), api.pose('reach', rand(0.25, 0.5)), api.pose('perch', 0.2),
			api.pose('reach', 0.3), api.pose('cater', rand(0.7, 1.2)));
	}
	function snack(c, api) {
		catchCaterpillar(c, api);
		c.push(api.pose('perch', rand(0.4, 0.9)));
	}

	// She sings too, though not as much.
	var HIS_ACTS = [[4, sing], [2, look], [1.5, hang], [1.5, snack]];
	var HER_ACTS = [[1, sing], [2, look], [2, hang], [2, snack]];

	// --------------------------------------------------- on the orange feeder

	function atTreat(c, api) {
		c.push(api.pose('perch', rand(0.3, 0.7)));
		var i, n = Math.floor(rand(2, 5));
		if (SPOTS[c.spot].faceLeft) { // jelly
			for (i = 0; i < n; i++) c.push(api.pose('reach', rand(0.4, 0.9)), api.pose('perch', rand(0.3, 0.7)));
			return;
		}
		for (i = 0; i < n; i++) {
			c.push(api.pose('reach', 0.2), api.pose('gape', rand(0.3, 0.5)), api.call(juice(api)), api.pose('reach', 0.2), api.pose('gape', rand(0.2, 0.4)),
				api.pose('reach', 0.15), api.pose('pulp', rand(0.5, 0.9)), api.pose('perch', rand(0.3, 0.6)));
		}
		c.push(api.call(function () { if (++meals === MEALS) Y.orange.look = 1; }));
	}

	function juice(api) {
		return function (c) {
			api.particle({ x: c.x + 15, y: c.y - 2, vx: rand(-4, 4), vy: 0, color: pick(JUICE), floor: GROUND - 1, life: rand(1, 1.6) });
		};
	}

	// ---------------------------------------------------------- the nest

	// Down to the lawn for a blade of dry grass, up to the nest, and in it goes.
	function weave(c, api) {
		c.errand = 'weave';
		c.push(api.fly(null, rand(GRASS[0], GRASS[1]), GROUND), api.pose('perch', rand(0.3, 0.6)), api.hop(pick([-6, 6])),
			api.pose('reach', 0.3), api.pose('perch', 0.2), api.pose('reach', 0.3), api.pose('carry', rand(0.6, 1)), api.set('load', 'grass'),
			api.fly('nest'), api.set('load', null), api.pose('carry', rand(0.3, 0.6)));
		for (var i = 0, n = Math.floor(rand(12, 20)); i < n; i++) c.push(api.pose(i % 2 ? 'weave_b' : 'weave_a', rand(0.14, 0.34)));
		c.push(api.call(function () { if (spring() && NEST.look < DONE) NEST.look++; }), api.pose('perch', rand(0.6, 1.2)), api.set('errand', null));
	}

	// A caterpillar off the oak, and over to the chicks with it.
	function dinner(c, api) {
		var from = api.freeSpots(function (s) { return s.kind === 'branch' && s.x > W; });
		if (!from.length) { c.errand = null; return false; }
		c.errand = 'dinner';
		c.push(api.fly(pick(from)));
		catchCaterpillar(c, api);
		c.push(api.set('load', 'cater'), api.fly('nest', AT_NEST.x, AT_NEST.y), api.set('load', null), api.pose('cater', 0.7));
		for (var i = 0; i < 2; i++) c.push(api.pose('perch', 0.16), api.pose('cater', 0.22));
		c.push(api.pose('perch', rand(0.8, 1.6)), api.set('errand', null));
		return true;
	}

	// ----------------------------------------------------------- his bows

	// The two of them on one limb: he stretches up tall, then bows low with his
	// tail spread, over and over. She has a look.
	function court(he, she, api) {
		var at = STAGE[Y.view.scene];
		[at.hers, at.his].forEach(function (name) { if (api.isTaken(name) && he.spot !== name && she.spot !== name) at = null; });
		if (!at) return false;
		he.clear();
		she.clear();
		he.courted = he.busy = she.busy = true;
		if (he.spot === at.hers) api.claim(he, null);
		if (she.spot !== at.hers || she.x !== SPOTS[at.hers].x || she.y !== SPOTS[at.hers].y) she.push(api.fly(at.hers));
		she.push(api.faceTo(-1), watch(he));
		he.push(api.fly(at.his, at.x, at.y),
			api.faceTo(1), { run: function (c, t) { return t > 8 || Math.abs(she.x - SPOTS[at.hers].x) < 1; } }, api.pose('perch', rand(0.4, 0.8)));
		for (var i = 0, n = Math.floor(rand(4, 7)); i < n; i++) he.push(api.pose('bow_a', rand(0.4, 0.6)), api.pose('bow_b', rand(0.5, 0.9)));
		he.push(api.pose('bow_a', 0.4), api.pose('perch', rand(0.4, 0.8)), api.set('errand', null));
		sing(he, api);
		return true;
	}

	// keeps an eye on him till he's through (or gives up on him)
	function watch(he) {
		return {
			run: function (c, t) {
				var k = t % 3.6;
				c.frame = k < 2.4 ? 'perch' : k > 3 && k < 3.12 ? 'blink' : 'front';
				if (t < 25 && !he.gone && !he.leaving && he.frame !== 'sing_a') return false;
				c.frame = 'perch';
				return true;
			}
		};
	}

	function herFor(he, api) {
		return api.critters().filter(function (o) { return o.def === def && !male(o) && !o.gone && !o.leaving && !o.errand && !o.load; })[0];
	}

	// ---------------------------------------------------------- the plan

	// They often come as a pair, him and her.
	function bringMate(c, api) {
		if (api.full() || api.countOf(def) >= api.maxOf(def) || !chance(0.5)) return;
		var m = api.spawn(def);
		api.setSex(m, male(c) ? 'female' : 'male');
		m.paired = true;
		m.x = c.x - rand(16, 34);
		m.y = c.y + rand(-10, 10);
	}

	// whether c can go to the nest: one of them at a time
	function nestFree(c, api) {
		return NEST.up && !api.isTaken('nest') && !api.critters().some(function (o) { return o.def === def && o !== c && o.errand; });
	}

	// In spring she adds to the nest, in summer they both feed the chicks.
	function tendNest(c, api) {
		if (!spring()) return chance(0.4) && dinner(c, api);
		if (male(c) || NEST.look >= DONE || !chance(0.4)) return false;
		weave(c, api);
		return true;
	}

	// Just landed in the oak: he may bow to her, else one thing and another.
	function inOak(c, api) {
		var she = male(c) && spring() && !c.courted && herFor(c, api);
		if (she && chance(0.5) && court(c, she, api)) return;
		for (var i = 0, n = Math.floor(rand(1, 4)); i < n; i++) api.doOne(c, male(c) ? HIS_ACTS : HER_ACTS);
	}

	function goTreat(c, api) {
		var treats = api.freeSpots('treat');
		return treats.length && chance(Y.view.scene ? 0.6 : 0.2) && api.flyToOne(c, treats);
	}

	function decide(c, api) {
		if (!c.paired) { c.paired = true; bringMate(c, api); }
		c.load = null;
		var kind = c.spot ? SPOTS[c.spot].kind : null, free = nestFree(c, api);
		if (free && c.errand === 'weave') { weave(c, api); return; }
		if (free && c.errand === 'dinner' && dinner(c, api)) return;
		if (kind && kind !== 'nest' && !c.busy) {
			c.busy = true;
			if (kind === 'treat') atTreat(c, api);
			else inOak(c, api);
			return;
		}
		c.busy = false;
		if (c.visits-- <= 0) { api.leave(c); return; }
		if (free && kind !== 'nest' && tendNest(c, api)) return; // the nest comes first
		if (kind !== 'treat' && goTreat(c, api)) return;
		if (!api.flyToOne(c, api.freeSpots(Y.onTree))) api.leave(c);
	}

	// ------------------------------------------------- the props, over time

	var meals = 0, freshIn = 0, season = null, peeking = false, peekFor = 10;
	WIB.addAmbience({
		update: function (dt, api) {
			if (season !== Y.season()) {
				season = Y.season();
				// in spring she has just begun; the rest of the year it's there
				NEST.look = spring() ? pick([0, 1]) : DONE;
				Y.orange.look = meals = 0;
				// the feeder is put away for the year
				if (!Y.orioleSeason()) api.critters().forEach(function (c) { if (c.spot && SPOTS[c.spot].kind === 'treat') api.scare(c); });
			}
			if (Y.orange.look) {
				if (!api.isTaken('treatR')) freshIn += dt;
				if (freshIn > 50) Y.orange.look = freshIn = meals = 0; // somebody put out a new one
			}
			if (season !== 'summer') return;
			// the chicks: up with their bills open when dinner comes, or in hope of it
			if ((peekFor -= dt) < 0) {
				peeking = !peeking;
				peekFor = peeking ? rand(1.5, 3.5) : rand(15, 45);
			}
			NEST.look = peeking || api.critters().some(bringsDinner) ? CHICKS : DONE;
		}
	});

	function bringsDinner(c) {
		return c.def === def && c.spot === 'nest' && (c.load === 'cater' || c.x === AT_NEST.x); // on its way, or there
	}

	// ------------------------------------------------------------ drawing

	function drawLoad(ctx, c, box) {
		var b = BILL[c.frame];
		if (!b) return;
		var x = WIB.api.frameX(c, box, b[0]), y = box.y + b[1];
		if (c.load === 'grass') {
			ctx.fillStyle = '#d8b46a';
			ctx.fillRect(c.face > 0 ? x - 5 : x - 1, y + 1, 7, 1);
			ctx.fillRect(x - c.face * 7, y + 2, 2, 1);
		} else {
			ctx.fillStyle = '#6fae3c';
			ctx.fillRect(c.face > 0 ? x - 1 : x - 2, y + 1, 4, 1);
			ctx.fillRect(x + c.face * 2, y + 2, 1, 2);
		}
	}

	function drawSong(ctx, c) {
		var x = c.x + c.face * 14, y = c.y - 23 - (c.frame === 'sing_b' ? 1 : 0);
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(x, y, 1, 2);
		ctx.fillRect(x + c.face * 3, y - 4 + Math.floor(c.t * 10) % 2, 2, 1);
	}

	var def = {
		code: 'baor',
		name: 'Baltimore Oriole',
		url: 'https://www.inaturalist.org/taxa/9346-Icterus-galbula',
		sheet: 'baor.png',
		w: 32, h: 28,
		sexes: ['male', 'female'],
		// weave and carry are blank for the male, the bows for the female
		frames: ['front', 'blink', 'perch', 'sing_a', 'sing_b', 'hop_crouch', 'hop_air', 'reach', 'gape', 'pulp', 'cater', 'hang',
			'carry', 'weave_a', 'weave_b', 'bow_a', 'bow_b', 'up', 'mid', 'down', 'glide', 'tuck', 'land'],
		// between the feet; the claws when hanging; mid-body in the air
		anchor: {
			front: [16, 27], blink: [16, 27], perch: [15, 25], sing_a: [15, 25], sing_b: [15, 25], hop_crouch: [15, 25], hop_air: [15, 25],
			reach: [15, 25], gape: [15, 25], pulp: [15, 25], cater: [15, 25], hang: [15, 1],
			carry: [15, 25], weave_a: [17, 25], weave_b: [17, 25], bow_a: [15, 25], bow_b: [15, 25],
			up: [16, 19], mid: [16, 18], down: [16, 10], glide: [16, 15], tuck: [16, 15], land: [18, 25]
		},
		thumb: 'perch',
		kit: 'flier',
		flight: {
			frames: ['up', 'mid', 'down', 'mid'],
			tucked: 'tuck',
			undulate: { period: 0.9, flap: 0.7, amp: 2 },
			glide: 'land',
			flareToGround: true,
			speed: 100,
			landFrame: function () { return 'perch'; }
		},
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'], weight: 0.8, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.visits = Math.floor(rand(4, 7));
		},
		onFlush: function (c) { c.load = c.errand = null; },
		decide: decide,
		drawExtra: function (ctx, c, box) {
			if (c.load) drawLoad(ctx, c, box);
			if (c.frame === 'sing_a' || c.frame === 'sing_b') drawSong(ctx, c);
		},
		still: function (api, make) {
			var he = make(), she = make();
			api.setSex(he, 'male');
			api.setSex(she, 'female');
			he.x = SPOTS.treatR.x; he.y = SPOTS.treatR.y; he.frame = 'pulp'; he.face = 1;
			var at = NEST.up ? SPOTS.nest : SPOTS.limb3;
			she.x = at.x; she.y = at.y; she.frame = NEST.up && spring() ? 'weave_a' : 'cater'; she.face = 1;
			NEST.look = spring() ? 1 : CHICKS;
			return [he, she];
		}
	};
	WIB.addSpecies(def);

	// ------------------------------------------------------------- scenes

	// Sends an oriole on an errand; the scene is over when it's done.
	function errand(what, sex) {
		return {
			start: function (api) {
				var c = api.cast(api.species('baor'), function (o) { return !sex || o.sex === sex; });
				if (!c) return { over: true };
				if (sex) api.setSex(c, sex);
				c.clear();
				c.load = null;
				api.critters().forEach(function (o) { if (o.def === def) o.errand = null; }); // this one's turn
				c.errand = what;
				c.paired = true;
				c.visits = Math.max(c.visits, 2);
				return { bird: c, t: 0 };
			},
			update: function (s, dt) {
				s.t += dt;
				if (!s.over && s.t > 60) s.bird.errand = null; // something came between
				return s.over || s.bird.gone || s.bird.leaving || !s.bird.errand;
			}
		};
	}

	var weaving = errand('weave', 'female'), feeding = errand('dinner');
	if (NEST.up) {
		WIB.addEvent({
			name: 'Oriole weaves her nest',
			critter: 'baor',
			scene: 1,
			when: { seasons: ['spring'], times: ['dawn', 'day', 'dusk'] },
			every: [240, 600],
			start: weaving.start,
			update: weaving.update
		});
		WIB.addEvent({
			name: 'Dinner for the oriole chicks',
			critter: 'baor',
			scene: 1,
			when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'] },
			every: [180, 420],
			start: feeding.start,
			update: feeding.update
		});
	}
	WIB.addEvent({
		name: 'The oriole takes a bow',
		critter: 'baor',
		when: { seasons: ['spring'], times: ['dawn', 'day', 'dusk'] },
		every: [300, 700],
		start: function (api) {
			var kind = api.species('baor');
			var he = api.cast(kind, male);
			if (he) api.setSex(he, 'male');
			var she = he && api.cast(kind, function (o) { return !male(o); });
			if (!she) return { over: true };
			api.setSex(she, 'female');
			he.paired = she.paired = true;
			he.load = she.load = she.errand = null;
			he.errand = 'bow';
			if (!court(he, she, api)) he.errand = null;
			return { bird: he, t: 0 };
		},
		update: feeding.update
	});
})();
