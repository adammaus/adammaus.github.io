/*
 * WI Birds: the yard's map, calendar and clock.
 *
 * Where everything is, the shared places critters can stand (SPOTS), and the
 * season and time of day in Madison (or the ones picked with the buttons).
 * scenery.js draws it all and engine.js brings it to life.
 *
 * Everything is in art pixels. "Yard coordinates" start OY pixels below the
 * top of the canvas, so the sky can grow without moving anything else.
 *
 * The yard is one wide world (WW across) seen through a window W wide: x is
 * a world x, and the camera says where the window starts. Scene 1, the
 * feeder, is world x 0 to W; scene 2 (the garden and pond) is W to WW.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds = window.WIBirds || {};

	var W = 360; // scene (window) size in art pixels
	var H = 190;
	var WW = 720; // the whole world: two scenes side by side
	var OX = 80; // feeder, suet and tree sit this far right, leaving room for the bath
	var OY = 40; // open sky above the yard; yard coordinates start below it

	function rand(a, b) { return a + Math.random() * (b - a); }
	function chance(p) { return Math.random() < p; }
	function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
	function lerp(a, b, p) { return a + (b - a) * p; }
	function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); } // 0 to 1, slow at both ends

	function seeded(seed) {
		return function () {
			seed = (seed + 0x6d2b79f5) | 0;
			var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	var GROUND = 128;
	var TRAY_Y = 58;
	var FEEDER_X = 182; // the feeder pole's center (world x)
	var BRANCH_Y = 44;
	// The low branch is crooked: its top edge zigzags through these points
	// (tree x, rise or drop from BRANCH_Y), lifting at the thin tip.
	var BRANCH_BENDS = [[150, -8], [158, -5], [168, -1], [178, 1], [190, -1], [198, -2], [208, 1], [218, 2], [230, 0], [244, 2], [257, 0]];
	function branchTop(x) {
		var b = BRANCH_BENDS;
		if (x <= b[0][0]) return BRANCH_Y + b[0][1];
		for (var i = 1; i < b.length; i++) {
			if (x <= b[i][0]) {
				var t = (x - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
				return BRANCH_Y + Math.round(b[i - 1][1] + (b[i][1] - b[i - 1][1]) * t);
			}
		}
		return BRANCH_Y + b[b.length - 1][1];
	}
	// and how thick it is there, from its tip (tree x 152) to the trunk
	function branchThick(x) { return 3 + Math.round((x - 152) / 105 * 4); }
	var BATH_X = 44, BATH_RIM = 100;
	var SNOWMAN = { x: 276, top: 82, nose: true }; // winter only; top: of its hat; nose: whether it still has one
	var CRAB = { x: 12, y: 36 }; // the crabapple twig that reaches in over the left edge: where its fruit starts
	var BOX_X = W + 318; // the birdhouse pole, behind the garden bed
	// The garden scene from left to right (scene x): the pond, open grass with
	// a pile of food on it, and the raised bed running off the right edge.
	var POND = { x0: 34, x1: 174, y0: 172, y1: 187 }; // the water, canvas y
	var PILE_X = 220;
	var ORANGE_X = W + 191; // the orange feeder, spring and summer: a cup of jelly and half an orange
	var BED_X = 262;
	// ground where seed-eaters feed, by scene: around the feeder, around the pile
	var FEED = [[OX + 40, OX + 175], [W + 188, W + 254]];

	// Places a critter can be. kind says what sort of place it is; group
	// lets a species keep, say, the whole feeder to one bird at a time; under
	// is where a limb's underside is, for whoever hangs from it.
	var SPOTS = {
		tray0: { x: FEEDER_X - 21, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		tray1: { x: FEEDER_X + 23, y: TRAY_Y, kind: 'tray', group: 'feeder' },
		// a woodpecker clinging to either end of the tray, bill reaching over the lip
		trayEdgeL: { x: FEEDER_X - 31, y: 63, kind: 'trayCling', group: 'feeder', faceRight: true },
		trayEdgeR: { x: FEEDER_X + 30, y: 63, kind: 'trayCling', group: 'feeder', faceLeft: true },
		// the suet cage hanging from the scrolled arm (cage x FEEDER_X + 31 to + 49)
		cling: { x: FEEDER_X + 31, y: 91, kind: 'cling', group: 'suet', faceRight: true },
		hang: { x: FEEDER_X + 40, y: 99, kind: 'hang', group: 'suet' },
		clingR: { x: FEEDER_X + 49, y: 91, kind: 'cling', group: 'suet', faceLeft: true },
		suetTop: { x: FEEDER_X + 40, y: 74, kind: 'top', group: 'suet' },
		branch0: { x: OX + 182, y: branchTop(182), kind: 'branch' },
		branch1: { x: OX + 203, y: branchTop(203), kind: 'branch' },
		branch2: { x: OX + 226, y: branchTop(226), kind: 'branch' },
		// on the bur oak limb above, where it levels out toward its tip
		upper0: { x: OX + 213, y: 0, kind: 'branch' },
		upper1: { x: OX + 229, y: 4, kind: 'branch' },
		// the brass finial on the very tip of the feeder roof (perched on like a branch)
		feederTop: { x: FEEDER_X - 1, y: 17, kind: 'branch', roof: true },
		trunk: { x: OX + 254, y: 84, kind: 'trunk', faceRight: true },
		// the hollow in the oak, home to a small owl
		knot: { x: OX + 265, y: 80, kind: 'knot', faceRight: true },
		// the sapsucker's wells in the bark (species/ybsa.js draws them)
		sapWells: { x: OX + 256, y: 64, kind: 'sap', faceRight: true },
		bathRim: { x: 30, y: BATH_RIM, kind: 'rim', faceRight: true },
		bathRim2: { x: 60, y: BATH_RIM, kind: 'rim', faceLeft: true },
		bathIn: { x: 44, y: BATH_RIM, kind: 'bath', group: 'bath' },

		// scene 2 (garden & pond), world x W and up
		// along the top of the oak's big lower limb, out over the pond
		limb0: { x: W + 32, y: 58, under: 68, kind: 'branch' },
		limb1: { x: W + 48, y: 55, under: 63, kind: 'branch' },
		limb2: { x: W + 80, y: 57, under: 63, kind: 'branch' },
		limb3: { x: W + 96, y: 59, under: 63, kind: 'branch' },
		// its tip, next to the oriole's nest
		nest: { x: W + 129, y: 52, kind: 'nest', faceRight: true },
		// the wren's nest box by the pond: on its roof, and feet on the rim of the hole
		boxRoof: { x: BOX_X, y: 55, kind: 'boxRoof' },
		boxHole: { x: BOX_X + 1, y: 72, kind: 'boxHole', faceRight: true }
	};
	['branch0', 'branch1', 'branch2'].forEach(function (k) { SPOTS[k].under = SPOTS[k].y + branchThick(SPOTS[k].x - OX); });
	// on the orange feeder, by the jelly and by the orange
	SPOTS.treatL = { x: ORANGE_X - 10, y: 99, kind: 'treat', faceLeft: true };
	SPOTS.treatR = { x: ORANGE_X + 10, y: 99, kind: 'treat', faceRight: true };
	// on the crabapple's lower twig, next to the fruit
	SPOTS.crab = { x: CRAB.x + 8, y: CRAB.y + 12, kind: 'crab', faceRight: true };
	// The pond's rim, where birds drink (not bathe): both ends and the back edge.
	SPOTS.pondL = { x: W + POND.x0 - 6, y: 140, kind: 'rim', pond: true, faceRight: true };
	SPOTS.pondR = { x: W + POND.x1 + 6, y: 140, kind: 'rim', pond: true, faceLeft: true };
	// the brush pile behind the pond: its left edge (scene x), its peak to
	// perch on, and the left side of its doorway
	var BRUSH_X = 46;
	SPOTS.brushTop = { x: W + BRUSH_X + 31, y: 102, kind: 'brush' };
	var BRUSH_DOOR = W + BRUSH_X + 16;
	// The doorway for a critter on its right or its left. jamb: the side of the
	// opening nearest to it; out: which way the lawn is from there; shows: where
	// it can be seen (yard boxes), on the lawn and in the lit part of the opening.
	var DOORWAY = {
		right: { jamb: BRUSH_DOOR + 13, out: 1, shows: [[BRUSH_DOOR + 13, -OY, W, H], [BRUSH_DOOR + 5, GROUND - 9, 8, 9]] },
		left: { jamb: BRUSH_DOOR + 2, out: -1, shows: [[BRUSH_DOOR + 2 - W, -OY, W, H], [BRUSH_DOOR + 2, GROUND - 9, 8, 9]] }
	};
	SPOTS.pondBack = { x: W + 96, y: 133, kind: 'rim', pond: true, faceRight: true };
	// the big lily pad, wide enough for a bullfrog (off the pond in winter)
	SPOTS.lilyPad = { x: W + 66, y: 143, kind: 'lilyPad', faceRight: true };
	// the snowman, for whoever fancies a bite (api.goSnowman): on its hat, on
	// its twig arms, and in the snow at its feet
	// (the holidays' hats are taller than its old felt one)
	SPOTS.snowHat = { x: SNOWMAN.x, get y() { return SNOWMAN.top - ({ christmas: 4, newyear: 7 }[specialDay()] || 0); }, kind: 'snowman' };
	SPOTS.snowArmL = { x: SNOWMAN.x - 17, y: 99, kind: 'snowman', faceRight: true };
	SPOTS.snowArmR = { x: SNOWMAN.x + 17, y: 99, kind: 'snowman', faceLeft: true };
	SPOTS.snowFootL = { x: SNOWMAN.x - 24, y: GROUND, kind: 'snowman', faceRight: true };
	SPOTS.snowFootR = { x: SNOWMAN.x + 24, y: GROUND, kind: 'snowman', faceLeft: true };
	// Room for three side by side, in either scene: along the low branch, and
	// along the limb over the pond.
	var ROWS = [
		['branch0', 'branch1', 'branch2'].map(function (k) { return { spot: k, x: SPOTS[k].x, y: SPOTS[k].y }; }),
		[{ spot: 'limb1', x: W + 50, y: 54 }, { spot: 'limb2', x: W + 73, y: 56 }, { spot: 'limb3', x: W + 96, y: 59 }]
	];
	// a limb of the oak, not the feeder's roof. For api.freeSpots.
	function onTree(s) { return s.kind === 'branch' && !s.roof; }
	// Rims worth landing on for a drink: the pond freezes over in winter,
	// while the bath is heated. For api.freeSpots.
	function canDrink(s) { return s.kind === 'rim' && !(s.pond && isWinter()); }
	// which way a bird on a rim spot faces to reach the water
	function toWater(name) {
		var s = SPOTS[name];
		if (s.faceRight) return 1;
		if (s.faceLeft) return -1;
		return s.x < BATH_X ? 1 : -1;
	}

	// The raised garden bed's plants, the same on every visit (scene x).
	// Coneflower and black-eyed Susan seed heads feed finches and chickadees
	// in fall and winter; goldenrods carry round galls that chickadees peck
	// open for the grub inside.
	var GARDEN = [];
	(function plant() {
		var rnd = seeded(7), kinds = ['cone', 'susan', 'gold', 'grass', 'milk'];
		var tall = { cone: 34, susan: 26, gold: 32, grass: 30, milk: 40 };
		for (var i = 0, x = BED_X + 5; x < W - 3; x += 7, i++) {
			var kind = kinds[i % kinds.length];
			GARDEN.push({ x: x, kind: kind, h: tall[kind] + Math.floor(rnd() * 9) - 4, lean: rnd() < 0.5 ? -1 : 1 });
		}
	})();
	// The coneflower at the bed's end is the one a junco pulls down for its
	// seeds (species/deju.js). Gone to seed it gets a layer to itself, one cell
	// for each step of the bend, and the engine draws the cell for stem.bend.
	// tips: where the seed head is at each step, in yard coordinates.
	GARDEN[0].h = 28; // as tall as the drawings of it bent
	var stem = {
		bend: 0, spot: 'seedHead0', x: W + GARDEN[0].x - 34, y: 130, w: 40, h: 42,
		tips: [[34, 8], [25, 9], [14, 17], [12, 32]].map(function (t) { return { x: W + GARDEN[0].x - 34 + t[0], y: 96 + t[1] }; })
	};
	// Two more props that change while you watch, drawn the same way: a cell of
	// the picture for each look. The oriole's nest: a few strands, half done,
	// done, chicks at the top (species/baor.js); it's down in winter. The orange:
	// fresh, picked over. from: where its cells start, clear of the stem's.
	// up: whether there is a nest at all. Taken down for now, too distracting.
	var nest = { up: false, look: 2, x: W + 136, y: OY + 33, w: 20, h: 28 };
	var orange = { look: 0, from: 200, x: SPOTS.treatR.x + 14, y: OY + SPOTS.treatR.y - 11, w: 11, h: 11 };
	var SEED_SEASONS = ['fall', 'winter']; // when the heads hold seed and the galls are worth opening
	GARDEN.forEach(function (pl, i) {
		var top = 172 - pl.h - OY; // the head, in yard coordinates
		if (pl.kind === 'cone' || pl.kind === 'susan') SPOTS['seedHead' + i] = { x: W + pl.x, y: top - 2, kind: 'seedHead' };
		// blossoms a hummingbird drinks from in summer
		if (pl.kind === 'cone' || pl.kind === 'milk') SPOTS['nectar' + i] = { x: W + pl.x, y: top, kind: 'nectar' };
		// the leaf a monarch lays on and its caterpillar eats
		if (pl.kind === 'milk') SPOTS['milkLeaf' + i] = { x: W + pl.x, y: top + 8, kind: 'milkLeaf' };
		// goldenrod in flower: fuel for monarchs in fall
		if (pl.kind === 'gold') SPOTS['plume' + i] = { x: W + pl.x + pl.lean * 2, y: top, kind: 'plume' };
		if (pl.kind === 'gold') {
			pl.gallY = 172 - Math.round(pl.h * 0.5);
			// feet low on the stem, so the bill meets the gall
			SPOTS['gall' + i] = { x: W + pl.x - 2, y: pl.gallY - OY + 10, kind: 'gall', faceRight: true };
		}
	});
	// Five more natives, fuller plants drawn from a picture (garden.png: a row
	// for each kind, a column for each season). BLOOMS are their flower heads,
	// from the plant's middle and canvas y, for bees to visit in summer.
	var NATIVES = [
		{ x: 272, row: 0, heads: [[-1, 148], [-7, 151], [7, 149], [2, 147]] }, // butterfly milkweed
		{ x: 286, row: 1, heads: [[-3, 136], [4, 138], [-9, 143], [9, 144]] }, // wild bergamot
		{ x: 302, row: 2, heads: [[0, 134], [-7, 143], [7, 140]] }, // prairie blazing star
		{ x: 322, row: 4, heads: [[-1, 136], [5, 138], [-6, 142]] }, // New England aster
		{ x: 336, row: 0, heads: [[-1, 148], [-7, 151], [7, 149], [2, 147]] },
		{ x: 346, row: 3, heads: [[-2, 128], [-8, 133], [5, 130], [10, 135]] } // cup plant
	];
	var BLOOMS = [];
	NATIVES.forEach(function (n, i) {
		var h = n.heads[0], x = W + n.x + h[0], y = h[1] - OY;
		if (n.row === 4) { // asters flower in fall, when the monarchs go through
			SPOTS['aster' + i] = { x: x, y: y, kind: 'plume' };
			return;
		}
		n.heads.forEach(function (d) { BLOOMS.push({ x: W + n.x + d[0], y: d[1] - OY }); });
		SPOTS['bloom' + i] = { x: x, y: y, kind: 'nectar' };
		if (n.row === 0) SPOTS['milkLeaf_' + i] = { x: W + n.x + 2, y: 113, kind: 'milkLeaf' };
		else SPOTS['seeds' + i] = { x: W + n.x + [0, -2, 0, -1][n.row], y: [0, 95, 91, 86][n.row], kind: 'seedHead' };
	});
	// Cardinal flowers along the front of the bed, a hummingbird's favorite.
	// Blossoms ring the stem, so the bill goes in 2 px short of it, on either
	// side, at two heights (dip is the lower one).
	var CARDINAL_X = [BED_X + 25, BED_X + 53, BED_X + 81];
	CARDINAL_X.forEach(function (x, i) {
		SPOTS['cardinal' + i] = { x: W + x, y: 158 - OY, kind: 'nectar', reach: 2, dip: 4, favorite: true };
	});
	function seedSeason() { return SEED_SEASONS.indexOf(season()) >= 0; }
	// the crabapple's fruit is red and ripe from August until it's eaten
	function fruitSeason() { return seedSeason() || lateSummer(); }
	// while orioles are about, there's fruit and jelly out for them
	function orioleSeason() { return season() === 'spring' || season() === 'summer'; }

	// which scene a world x is in (0 = feeder, 1 = garden & pond)
	function sceneOf(x) { return x < W ? 0 : 1; }
	// Where bird c feeds on the ground: around it if it's already down there,
	// else in the scene on screen.
	function feedRange(c) { return FEED[c.y === GROUND && !c.spot ? sceneOf(c.x) : view.scene]; }
	var SCENES = ['Feeder', 'Garden & pond'];

	// The yard follows the date and clock in Madison unless visitors pick a
	// season or time of day with the buttons under the scene.
	// camera: where the window starts in the world (slides between scenes)
	var view = { season: null, time: null, scene: 0, camera: 0 };
	function camera() { return view.camera; }

	// The date and time in Madison right now, wherever the visitor is.
	// Kept for a second, since the yard asks many times a frame.
	var CLOCK = null, clockAt = 0, clockNow = null;
	try {
		CLOCK = new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Chicago', hourCycle: 'h23',
			year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
		});
	} catch (e) { /* no time zone data: fall back to the visitor's clock */ }
	// ?date=10-31 in the page's URL previews another day of the year.
	var PREVIEW = /[?&]date=(\d{1,2})-(\d{1,2})\b/.exec(window.location.search);
	function madison() {
		var now = Date.now();
		if (clockNow && Math.abs(now - clockAt) < 1000) return clockNow;
		var d = new Date(now), at = {};
		if (CLOCK) {
			CLOCK.formatToParts(d).forEach(function (p) { at[p.type] = +p.value; });
		} else {
			at = { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
		}
		var wall = Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute, at.second);
		var behind = Math.round((now - wall) / 36e5);
		if (PREVIEW) {
			at.month = Math.max(1, Math.min(12, +PREVIEW[1]));
			at.day = Math.max(1, Math.min(31, +PREVIEW[2]));
			wall = Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute, at.second);
		}
		clockAt = now;
		clockNow = {
			month: at.month - 1, // 0 = January
			day: at.day,
			hour: at.hour + at.minute / 60,
			dayOfYear: (wall - Date.UTC(at.year, 0, 0)) / 864e5,
			// hours behind UTC: 6 in standard time, 5 in daylight time
			behind: behind
		};
		return clockNow;
	}

	function seasonNow() {
		return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer',
			'fall', 'fall', 'fall', 'winter'][madison().month];
	}
	function season() { return view.season || seasonNow(); }
	function isWinter() { return season() === 'winter'; }

	// Decorations that go with the calendar: 'pumpkin' in October, 'lights' on
	// the birdhouse from December 15. These come whatever season is showing:
	// 'christmas', December 23 to 30, for Santa hats and the sleigh; 'newyear',
	// December 31 and January 1, for party hats and the party; and 'decked',
	// January 2, when only the wreath and the lights are still up.
	function specialDay() {
		var m = madison();
		if (m.month === 11 && m.day >= 23) return m.day <= 30 ? 'christmas' : 'newyear';
		if (m.month === 0 && m.day <= 2) return m.day === 1 ? 'newyear' : 'decked';
		if (m.month === 9 && season() === 'fall') return 'pumpkin';
		if (m.month === 11 && m.day >= 15 && isWinter()) return 'lights';
		return '';
	}
	// The wreath and the lights are up, December 23 to January 2.
	function isDecked() { return /^(christmas|newyear|decked)$/.test(specialDay()); }
	// Cicada season: August into September, or whenever Summer is picked.
	function lateSummer() {
		var m = madison().month;
		return view.season ? view.season === 'summer' : m === 7 || m === 8;
	}

	// Sunrise and sunset in Madison today, on Madison's clock: the sun's
	// declination and the equation of time at its spot on the map. Dawn runs
	// from civil twilight, when chickadees start calling, to a bit after
	// sunrise; dusk mirrors it.
	var LATITUDE = 43.07, LONGITUDE = -89.4;
	function sunTimes(m) {
		var doy = m.dayOfYear;
		var g = 2 * Math.PI / 365 * (doy - 1);
		var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
			0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
		var eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
			0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)); // minutes
		var lat = LATITUDE * Math.PI / 180;
		var cosH = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
		var halfDay = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI / 15; // hours
		var noon = 12 - LONGITUDE / 15 - m.behind - eqTime / 60;
		return { rise: noon - halfDay, set: noon + halfDay };
	}

	function timeNow() {
		var m = madison();
		var sun = m.sun = m.sun || sunTimes(m); // worked out once for each reading of the clock
		var h = m.hour;
		if (h >= sun.rise - 0.6 && h < sun.rise + 0.4) return 'dawn';
		if (h >= sun.set - 0.4 && h < sun.set + 0.6) return 'dusk';
		return h > sun.rise && h < sun.set ? 'day' : 'night';
	}
	function timeOfDay() { return view.time || timeNow(); }
	function isNight() { return timeOfDay() === 'night'; }

	// What the oak looks like this month (Wisconsin timing). Oaks hold on to
	// some dead brown leaves all winter, so winter keeps a few.
	var FOLIAGE = {
		winter: { density: 0.05, colors: ['#8a6a44', '#7a5a38'] },
		bare: { density: 0, colors: [] },
		buds: { density: 0.14, colors: ['#9c5a48', '#b4c46c'], small: true },
		spring: { density: 0.6, colors: ['#a5d86e', '#8cc95a', '#74b34a'] },
		summer: { density: 1.05, colors: ['#5a9a44', '#4f8f3c', '#3f7a35', '#2f6129'] },
		earlyFall: { density: 1.0, colors: ['#c9a43a', '#4f8f3c', '#3f7a35', '#6b8a34'] },
		fall: { density: 0.9, colors: ['#e0a83a', '#d98a2e', '#c0612b', '#a8432a', '#8a5a2b'] },
		lateFall: { density: 0.3, colors: ['#8a5a2b', '#7a4a26', '#a0703a'] }
	};
	function foliage() {
		return view.season || ['winter', 'winter', 'bare', 'buds', 'spring', 'summer', 'summer', 'summer',
			'earlyFall', 'fall', 'lateFall', 'winter'][madison().month];
	}
	// Leaves that drift down in fall, per second.
	function leafFallRate() {
		var f = foliage();
		return f === 'fall' ? 0.5 : f === 'lateFall' ? 0.2 : f === 'earlyFall' ? 0.05 : 0;
	}

	// What the other files get to use. scenery.js adds the drawing.
	WIB.yard = {
		// the world and its sizes
		W: W, WW: WW, H: H, OX: OX, OY: OY, GROUND: GROUND,
		// where things are
		TRAY_Y: TRAY_Y, FEEDER_X: FEEDER_X, BRANCH_Y: BRANCH_Y, BRANCH_BENDS: BRANCH_BENDS, branchTop: branchTop, branchThick: branchThick,
		TRUNK_X: OX + 266,
		BATH_X: BATH_X, BATH_RIM: BATH_RIM, SNOWMAN: SNOWMAN, ORANGE_X: ORANGE_X, CRAB: CRAB, BOX_X: BOX_X, POND: POND, PILE_X: PILE_X, BRUSH_X: BRUSH_X, BRUSH_DOOR: BRUSH_DOOR, DOORWAY: DOORWAY, BED_X: BED_X,
		CHIMNEY: [129, 129 - OY], // where the house's smoke comes out (yard coordinates)
		// the garden bed's plants
		GARDEN: GARDEN, NATIVES: NATIVES, CARDINAL_X: CARDINAL_X, BLOOMS: BLOOMS,
		// props that change while you watch
		stem: stem, nest: nest, orange: orange,
		// spots for critters
		SPOTS: SPOTS, ROWS: ROWS, FEED: FEED, feedRange: feedRange, onTree: onTree, toWater: toWater, canDrink: canDrink,
		// the two scenes and the camera
		view: view, camera: camera, sceneOf: sceneOf, SCENES: SCENES,
		// the calendar and the clock
		madison: madison, sunTimes: sunTimes, season: season, isWinter: isWinter, seedSeason: seedSeason, lateSummer: lateSummer, fruitSeason: fruitSeason, orioleSeason: orioleSeason,
		specialDay: specialDay, isDecked: isDecked, timeOfDay: timeOfDay, isNight: isNight,
		foliage: foliage, FOLIAGE: FOLIAGE, leafFallRate: leafFallRate,
		rand: rand, chance: chance, pick: pick, ease: ease, lerp: lerp, seeded: seeded
	};
})();
