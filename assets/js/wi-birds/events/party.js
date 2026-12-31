/*
 * WI Birds event: the New Year's party.
 *
 * On December 31 and January 1, at any time of day. Everyone in the yard
 * heads off, and the guests drop in wearing party hats: juncos, chickadees,
 * a pair of cardinals and a pair of Mourning Doves. A pole goes up on the
 * feeder's roof and a glittering ball comes down it while the seconds count
 * from ten. When it lands, the new year lights up, confetti falls and
 * everybody dances. Then the couples smooch, the ball goes back up, and all
 * but the chickadees fly home.
 *
 * With the sound on (sound.js), a voice counts down, they dance to Auld Lang
 * Syne, and smooch to a slow bit of it.
 *
 * The scene runs on one clock, s.t, and every guest looks up on it what to do
 * (partying()). A guest that gets scared off is missed, but not waited for.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var rand = Y.rand, pick = Y.pick;

	// When what happens, in seconds.
	var GUESTS = 2, NEXT_GUEST = 0.5; // the first one comes in, and how soon the others follow
	var COUNT = 9; // ten!
	var MIDNIGHT = COUNT + 10;
	var KISS = MIDNIGHT + 19;
	var HOME = KISS + 10;
	var OVER = HOME + 4.5;
	var EVERY = 600; // from the start of one party to the next
	var BEAT = 0.42; // of the music only they can hear

	// The couples: where each one dances (left, then right), where the two meet
	// for a smooch, and how far apart they stand for that when their bills touch.
	var TRAY = Y.SPOTS.tray0.y;
	var COUPLES = [
		{ code: 'modo', sexes: ['m', 'f'], x: [30, 72], y: [142, 145], meet: 51, gap: 27, spots: [] },
		{ code: 'deju', sexes: ['slate', 'brown'], x: [100, 134], y: [135, 140], meet: 117, gap: 27, spots: [] },
		{ code: 'bcch', x: [Y.SPOTS.tray0.x, Y.SPOTS.tray1.x], y: [TRAY, TRAY], meet: Y.FEEDER_X, gap: 19, spots: ['tray0', 'tray1'] },
		{ code: 'deju', sexes: ['brown', 'slate'], x: [166, 200], y: [141, 137], meet: 183, gap: 27, spots: [] },
		{ code: 'noca', sexes: ['m', 'f'], x: [228, 267], y: [135, 138], meet: 247, gap: 31, spots: [] }
	];

	// ------------------------------------------------------------ the guests

	// What each kind does: idle, while it waits; dance, a step for each half
	// beat as [frame, facing (1 or -1, times its own), hop height, step aside
	// (px)]; kiss, the frame with the bill forward.
	var TWIRL = [
		['hover_front_up', 1, 1], ['hover_qfront_up', 1, 2], ['hover_qback_up', 1, 3], ['hover_back_up', 1, 3],
		['hover_qback_up', -1, 3], ['hover_qfront_up', -1, 2], ['hover_front_up', 1, 1], ['hover_front_down', 1, 0]
	];
	var AIRBORNE = 13; // px from a junco's feet up to where its twirling frames are anchored
	var MOVES = {
		deju: {
			idle: ['front', 'look_l', 'front', 'look_r', 'blink', 'front'],
			dance: TWIRL.concat([
				['look_l', 1, 0], ['look_l', 1, 3], ['look_r', 1, 0], ['look_r', 1, 3],
				['puff', 1, 0], ['front', 1, 4], ['puff', 1, 0], ['front', 1, 4]
			]),
			kiss: 'perch'
		},
		bcch: {
			idle: ['front', 'look_l', 'front', 'look_r', 'blink', 'front'],
			dance: [
				['look_l', 1, 0], ['look_l', 1, 3], ['look_r', 1, 0], ['look_r', 1, 3],
				['front_bow', 1, 0], ['front', 1, 0], ['front_bow', 1, 0], ['front', 1, 4]
			],
			kiss: 'perch'
		},
		noca: {
			idle: ['front', 'front', 'perch', 'crest', 'perch', 'blink'],
			dance: [
				['perch', 1, 0, 0], ['crest', 1, 4, 1], ['perch', 1, 0, 2], ['crest', 1, 4, 3],
				['perch', -1, 0, 3], ['crest', -1, 4, 2], ['perch', -1, 0, 1], ['crest', -1, 4, 0],
				['front', 1, 0, 0], ['front', 1, 3, 0], ['blink', 1, 0, 0], ['front', 1, 3, 0],
				['perch', 1, 0, 0], ['crest', 1, 0, 0], ['perch', -1, 0, 0], ['crest', -1, 0, 0]
			],
			kiss: 'pass'
		},
		modo: {
			idle: ['perch', 'front', 'front', 'perch', 'blink', 'front'],
			dance: [
				['walk_a', 1, 0, 0], ['walk_b', 1, 0, 2], ['walk_a', 1, 0, 4], ['walk_b', 1, 0, 6],
				['coo', 1, 0, 6], ['coo', 1, 0, 6], ['perch', 1, 0, 6], ['perch', 1, 0, 6],
				['walk_a', -1, 0, 6], ['walk_b', -1, 0, 4], ['walk_a', -1, 0, 2], ['walk_b', -1, 0, 0],
				['coo', -1, 0, 0], ['coo', -1, 0, 0], ['perch', -1, 0, 0], ['perch', -1, 0, 0]
			],
			kiss: 'perch'
		}
	};

	function here(c) { return c && !c.gone && !c.leaving; }
	function hop(p, height) { return -Math.round(Math.sin(Math.PI * p) * height); }

	// Waiting for the ball: a look around now and then, and a hop for each of
	// the last three seconds.
	function waitForIt(c, s) {
		var g = c.partyHat, left = MIDNIGHT - s.t, idle = MOVES[c.def.code].idle;
		c.face = g.face;
		c.frame = left < 3 ? 'front' : idle[Math.floor(s.t * 0.9 + g.n * 1.7) % idle.length];
		var p = 1 - left % 1;
		c.hopY = left < 3 && p < 0.35 ? hop(p / 0.35, 4) : 0;
	}

	// One partner is half a dance ahead, so there's always one of them twirling.
	function dance(c, s) {
		var g = c.partyHat, steps = MOVES[c.def.code].dance;
		var beats = Math.max(0, s.t - MIDNIGHT) / (BEAT / 2), n = Math.floor(beats);
		var step = steps[(n + (g.right ? steps.length / 2 : 0)) % steps.length];
		c.frame = step[0];
		c.face = step[1] * g.face;
		c.x = g.x + (step[3] || 0) * g.face;
		c.hopY = hop(beats - n, step[2]) - (/^hover/.test(step[0]) ? AIRBORNE : 0);
	}

	// Over to each other, and three smooches with a look in between.
	var MEET = 1.6, SMOOCH = 2.4; // seconds
	function smooch(c, s) {
		var g = c.partyHat, code = c.def.code, t = s.t - KISS - g.couple * 0.25;
		var x = g.meet - g.face * (g.gap / 2 + 1);
		if (g.from == null) g.from = c.x;
		var p = Math.max(0, Math.min(1, t / MEET)), far = x - g.from;
		c.face = p < 1 && Math.abs(far) > 2 ? (far > 0 ? 1 : -1) : g.face;
		c.x = g.from + far * p;
		c.hopY = 0;
		if (p < 1) {
			var step = p * 5 % 1;
			if (code === 'modo') c.frame = step < 0.5 ? 'walk_a' : 'walk_b';
			else {
				c.frame = step < 0.3 ? 'hop_crouch' : 'hop_air';
				c.hopY = step < 0.3 ? 0 : hop((step - 0.3) / 0.7, 4);
			}
			return;
		}
		var k = (t - MEET) / SMOOCH, n = Math.floor(k), part = k - n;
		if (!here(g.mate)) { c.frame = part < 0.5 ? 'front' : 'perch'; return; } // stood up
		if (n > 2) { c.frame = 'front'; return; }
		var kissing = part > 0.3 && part < 0.75;
		c.frame = kissing ? MOVES[code].kiss : 'perch';
		if (kissing) c.x += g.face;
		if (kissing && g.kissed !== n && !g.right) {
			g.kissed = n;
			var top = c.y - (code === 'bcch' ? 20 : 26);
			s.hearts.push({ x: g.meet, y: top, t: 0, big: true });
			s.hearts.push({ x: g.meet + pick([-7, 7]), y: top + 2, t: -0.3 });
		}
	}

	// Task: the whole party, for one guest.
	function partying(s) {
		return { run: function (c) {
			if (s.t < MIDNIGHT) waitForIt(c, s);
			else if (s.t < KISS) dance(c, s);
			else smooch(c, s);
			return false; // until it's sent home
		} };
	}

	function invite(s, api) {
		COUPLES.forEach(function (pair, couple) {
			[0, 1].forEach(function (i) {
				s.list.push({
					code: pair.code, sex: pair.sexes && pair.sexes[i], spot: pair.spots[i], couple: couple, right: i === 1,
					x: pair.x[i], y: pair.y[i], face: i ? -1 : 1, meet: pair.meet, gap: pair.gap
				});
			});
		});
		// in no particular order
		s.list.sort(function () { return Math.random() - 0.5; });
		s.list = s.list.filter(function (g) { return api.species(g.code); });
	}

	function arrive(g, s, api) {
		var c = api.spawn(api.species(g.code));
		if (g.sex) api.setSex(c, g.sex);
		g.n = s.guests.length;
		c.partyHat = g; // on its head, and its place on the dance floor
		c.stripes = g.n % WIB.hats.STRIPES;
		c.summoned = true; // whatever the season and the hour
		s.guests.push(c);
		s.guests.forEach(function (o) {
			if (o !== c && o.partyHat.couple === g.couple) { g.mate = o; o.partyHat.mate = c; }
		});
		c.push(g.spot ? api.fly(g.spot) : api.fly(null, g.x, g.y), partying(s));
	}

	function sendHome(c, api) {
		if (!here(c)) return;
		c.clear();
		if (c.def.code !== 'bcch') { api.leave(c); return; }
		// the chickadees stay on, and take up their day where they are
		c.partyHat = null;
		c.summoned = false;
	}

	// ----------------------------------------------- the ball and the lights

	var X = Y.FEEDER_X - 1; // the ornament on the feeder's roof
	var ROOF = 17, SKY = -Y.OY; // top of the ornament, and of the picture
	var RADIUS = 8, HIGH = -28, LOW = ROOF - RADIUS; // the ball, and how far it travels
	var GLITTER = ['#7fe3ff', '#ffffff', '#ff8ad0', '#ffe27a', '#9a8cff', '#8affc0'];
	var CONFETTI = ['#ff5fb0', '#5fd0ff', '#ffe060', '#8a7bff', '#6affa0', '#ff8a4a'];
	var DIGITS = {
		0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
		2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'],
		4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
		6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'],
		8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111']
	};
	var HEART = { big: ['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], small: ['r.r', 'rrr', '.r.'] };

	// The new year: the one that's half a year from now on both of its days.
	function newYear() { return new Date(Date.now() + 182 * 864e5).getFullYear(); }

	// The ball, once for each way its mirrors can catch the light.
	var ballArt = null;
	function drawBalls() {
		ballArt = document.createElement('canvas');
		ballArt.width = RADIUS * 2 * GLITTER.length;
		ballArt.height = RADIUS * 2;
		var b = ballArt.getContext('2d');
		GLITTER.forEach(function (_, n) {
			for (var j = 0; j < RADIUS * 2; j++) {
				var up = j + 0.5 - RADIUS, half = Math.floor(Math.sqrt(RADIUS * RADIUS - up * up));
				for (var i = RADIUS - half; i < RADIUS + half; i++) {
					var edge = i === RADIUS - half || i === RADIUS + half - 1 || !j || j === RADIUS * 2 - 1;
					var seam = i % 3 === 2 || j % 3 === 2;
					b.fillStyle = edge ? '#3a4668' : seam ? '#7d8fb8' : GLITTER[(Math.floor(i / 3) * 3 + Math.floor(j / 3) * 5 + n) % GLITTER.length];
					b.fillRect(n * RADIUS * 2 + i, j, 1, 1);
				}
			}
			b.fillStyle = '#ffffff';
			b.fillRect(n * RADIUS * 2 + 4, 3, 2, 1);
			b.fillRect(n * RADIUS * 2 + 3, 4, 1, 2);
		});
	}

	function disc(ctx, x, y, rx, ry) {
		for (var j = -ry; j <= ry; j++) {
			var half = Math.round(rx * Math.sqrt(1 - j * j / (ry * ry + ry)));
			ctx.fillRect(x - half, y + j, half * 2, 1);
		}
	}

	// the ball's middle: down the pole with the count, and back up at the end
	function ballY(s) {
		var down = Math.max(0, Math.min(1, (s.t - COUNT) / 10));
		var off = Math.max(0, 1 - Math.max(0, s.t - GUESTS) / (COUNT - GUESTS - 1), (s.t - HOME) / 3); // out of the picture
		return Math.round(HIGH + (LOW - HIGH) * down - off * (s.t < COUNT ? 24 : 60));
	}

	function drawBall(ctx, s) {
		var up = Math.min(1, s.t / 2, Math.max(0, (OVER - s.t) / 1.5)), top = Math.round(ROOF + (SKY - ROOF) * up);
		if (top < ROOF) {
			ctx.fillStyle = '#2c3040';
			ctx.fillRect(X - 1, top, 2, ROOF - top);
			ctx.fillStyle = '#5a6078';
			ctx.fillRect(X - 1, top, 1, ROOF - top);
		}
		if (s.t < GUESTS) return;
		var y = ballY(s), landed = s.t >= MIDNIGHT;
		[[15, 0.1], [12, 0.14], [10, 0.2]].forEach(function (glow) {
			ctx.fillStyle = 'rgba(255, 240, 190, ' + glow[1] + ')';
			disc(ctx, X, y, glow[0], glow[0]);
		});
		if (!ballArt) drawBalls();
		var n = Math.floor(s.t * (landed ? 7 : 4)) % GLITTER.length, d = RADIUS * 2;
		ctx.drawImage(ballArt, n * d, 0, d, d, X - RADIUS, y - RADIUS, d, d);
		ctx.fillStyle = '#ffffff';
		[[-12, -3], [11, 4], [3, -12], [-8, 9]].forEach(function (at, i) { // glints
			if (Math.floor(s.t * 4) % 4 === i) return;
			ctx.fillRect(X + at[0] - 1, y + at[1], 3, 1);
			ctx.fillRect(X + at[0], y + at[1] - 1, 1, 3);
		});
	}

	// A number in light bulbs, four pixels to a bulb and its gap.
	function bulbs(ctx, digit, x, y) {
		['rgba(70, 44, 12, 0.8)', '#ffe27a'].forEach(function (color, lit) {
			ctx.fillStyle = color;
			DIGITS[digit].forEach(function (row, j) {
				for (var i = 0; i < 3; i++) {
					if (row[i] === '1') ctx.fillRect(x + i * 4 - 1 + lit, y + j * 4 - 1 + lit, 5 - lit * 2, 5 - lit * 2);
				}
			});
		});
	}

	function drawNumbers(ctx, s) {
		if (s.t >= COUNT && s.t < MIDNIGHT) {
			var left = String(Math.ceil(MIDNIGHT - s.t)); // beside the ball's way down
			for (var i = 0; i < left.length; i++) bulbs(ctx, left[i], X + 27 + i * 15, -32);
			return;
		}
		// the year takes a moment to come on, and flickers as bulbs do
		var on = s.t - MIDNIGHT;
		if (on < 0 || s.t > HOME || (on < 0.9 && Math.floor(on * 10) % 3 === 1)) return;
		[-42, -27, 16, 31].forEach(function (dx, i) { bulbs(ctx, s.year[i], X + dx, -22); });
	}

	// Colored lights from the ball, wandering over the lawn.
	var LIGHTS = [[62, '#ff5fb0'], [112, '#5fd0ff'], [158, '#ffe060'], [206, '#8a7bff'], [250, '#6affa0']];
	function drawLights(ctx, s) {
		var on = Math.min(1, s.t - MIDNIGHT, (HOME + 1 - s.t));
		if (on <= 0) return;
		ctx.globalAlpha = 0.3 * on;
		LIGHTS.forEach(function (light, i) {
			ctx.fillStyle = light[1];
			disc(ctx, Math.round(light[0] + Math.sin(s.t * 0.9 + i * 2) * 16), 138 + i % 2 * 6, 17, 4);
		});
		ctx.globalAlpha = 1;
	}

	var HEART_LIFE = 2; // seconds
	function drawHeart(ctx, h) {
		if (h.t < 0) return;
		var rows = h.big ? HEART.big : HEART.small;
		var x = Math.round(h.x + Math.sin(h.t * 3) * 2) - (rows[0].length >> 1), y = Math.round(h.y - h.t * 9);
		ctx.globalAlpha = Math.min(1, (HEART_LIFE - h.t) * 2);
		rows.forEach(function (row, j) {
			for (var i = 0; i < row.length; i++) {
				if (row[i] === '.') continue;
				ctx.fillStyle = row[i] === 'p' ? '#ffc4d8' : '#ff4f86';
				ctx.fillRect(x + i, y + j, 1, 1);
			}
		});
		ctx.globalAlpha = 1;
	}

	// It comes down like the oak's leaves, and lies on the lawn for a while.
	function confetti(api, n) {
		for (var i = 0; i < n; i++) {
			api.particle({
				x: rand(20, 320), y: SKY - rand(0, 30), vx: rand(-4, 4), vy: rand(16, 30), leaf: true, w: 2, t: rand(0, 6),
				color: pick(CONFETTI), floor: Math.floor(rand(Y.GROUND + 1, Y.GROUND + 21)), life: rand(12, 26)
			});
		}
	}

	// ------------------------------------------------------------- the music

	// Auld Lang Syne (traditional): [half steps from middle C, beats].
	var TUNE = [
		[0, 1], [5, 1.5], [5, 0.5], [5, 1], [9, 1], [7, 1.5], [5, 0.5], [7, 1], [9, 1],
		[5, 1.5], [5, 0.5], [9, 1], [12, 1], [14, 3], [14, 1], [12, 1.5], [9, 0.5], [9, 1], [5, 1],
		[7, 1.5], [5, 0.5], [7, 1], [9, 1], [5, 1.5], [2, 0.5], [2, 1], [0, 1], [5, 3]
	];
	var SLOW_FROM = 14; // the note where the last four bars start
	// the chord for each two beats after the first note: root, third, fifth
	var F = [5, 9, 12], C = [0, 4, 7], B_FLAT = [-2, 2, 5];
	var CHORDS = [F, F, C, C, F, F, B_FLAT, B_FLAT, F, F, C, C, B_FLAT, C, F, F];
	var INTRO = 11; // beats of drums before the tune comes in
	var SLOW = 0.58; // seconds to a beat for the smooches

	// Everything there is to hear, as [when, play(seconds from now)], in order.
	var SCORE = (function () {
		var S = WIB.sound, score = [];
		if (!S) return score;
		function add(at, play) { score.push([at, play]); }
		function melody(notes, from, beat, o, up) {
			notes.forEach(function (n) {
				add(from, function (d) { S.note(d, n[0] + up, Math.max(0.25, n[1] * beat * o.ring), o); });
				from += n[1] * beat;
			});
		}
		// the count: a voice, over a tick that rises for the last three
		['ten', 'nine', 'eight', 'seven', 'six', 'five', 'four', 'three', 'two', 'one'].forEach(function (word, i) {
			add(COUNT + i, function (d) {
				S.say(word);
				S.note(d, i > 6 ? 12 + (i - 6) * 2 : 12, 0.12, { wave: 'square', volume: 0.08 });
			});
		});
		add(MIDNIGHT, function (d) {
			S.say('Happy New Year!');
			[5, 9, 12, 17, 21, 24].forEach(function (p, i) { S.note(d + i * 0.07, p, 1.2, { volume: 0.25 }); });
			S.puff(d, 1.4, 0.2, 3000); // confetti
		});
		// the dance: kick, snare and shaker, a bass, and the tune over it
		for (var b = 0; MIDNIGHT + b * BEAT < KISS - BEAT; b++) (function (b) {
			var at = MIDNIGHT + b * BEAT, bar = b - INTRO - 1, chord = bar >= 0 && CHORDS[bar >> 1] || F;
			add(at, function (d) {
				S.note(d, -12, 0.16, { wave: 'sine', volume: 0.7, slideTo: 45 });
				if (b % 2) S.puff(d, 0.12, 0.25, 1500);
				S.note(d, chord[0] - 24 + (b % 2 ? 7 : 0), 0.3, { volume: 0.5 });
			});
			add(at + BEAT / 2, function (d) {
				S.puff(d, 0.05, 0.15, 7000);
				chord.forEach(function (p) { S.note(d, p, 0.14, { wave: 'square', volume: 0.035 }); });
			});
		})(b);
		melody(TUNE, MIDNIGHT + INTRO * BEAT, BEAT, { wave: 'square', volume: 0.12, ring: 0.95 }, 12);
		// the smooches: a music box
		melody(TUNE.slice(SLOW_FROM), KISS, SLOW, { wave: 'sine', volume: 0.3, ring: 2.2 }, 12);
		for (var h = 0; h < 8; h++) (function (chord, at) {
			chord.forEach(function (p, i) { add(at + i * SLOW / 2, function (d) { S.note(d, p, 1.4, { volume: 0.12 }); }); });
		})(CHORDS[8 + h], KISS + SLOW * (1 + h * 2));
		return score.sort(function (a, b) { return a[0] - b[0]; });
	})();

	// Plays what comes up next, a moment ahead so that it keeps time however
	// unevenly the yard's frames come.
	var AHEAD = 0.12;
	function playAlong(s) {
		while (s.played < SCORE.length && SCORE[s.played][0] < s.t + AHEAD) {
			var next = SCORE[s.played++];
			if (next[0] > s.t - 0.1) next[1](next[0] - s.t); // not what an early end skipped
		}
	}

	// ------------------------------------------------------------- the event

	var on = null; // the party going on, for the hearts

	WIB.addEvent({
		name: 'New Year\u2019s party',
		scene: 0,
		when: { day: 'newyear' },
		first: [60, 300],
		every: [EVERY - OVER, EVERY - OVER], // from the end of one to the start of the next
		solo: true,
		sound: true,
		start: function (api) {
			var s = on = { t: 0, year: String(newYear()), list: [], guests: [], hearts: [], left: 0, played: 0 };
			invite(s, api);
			api.critters().forEach(function (c) {
				if (c.gone || c.leaving || c.def.distant) return;
				c.clear();
				api.leave(c);
			});
			return s;
		},
		update: function (s, dt, api) {
			var before = s.t;
			s.t += dt;
			api.calm(2); // nobody new until it's over
			function now(at) { return before < at && s.t >= at; }

			if (s.list.length && s.t < KISS && s.t >= GUESTS + s.guests.length * NEXT_GUEST && !api.packed()) arrive(s.list.pop(), s, api);
			if (now(MIDNIGHT)) confetti(api, 90);
			if (s.t > MIDNIGHT && s.t < KISS && Math.random() < 5 * dt) confetti(api, 1);

			s.hearts.forEach(function (h) { h.t += dt; });
			s.hearts = s.hearts.filter(function (h) { return h.t < HEART_LIFE; });

			// a hawk can end any party early
			if (s.t >= COUNT && s.t < HOME && !s.guests.some(here)) s.t = HOME;
			// home, one after the other
			while (s.left < s.guests.length && s.t >= HOME + s.left * 0.3) sendHome(s.guests[s.left++], api);
			playAlong(s);
			return s.t >= OVER;
		},
		draw: function (ctx, s) {
			drawLights(ctx, s);
			drawBall(ctx, s);
			drawNumbers(ctx, s);
		}
	});

	// hearts go in front of everybody
	WIB.addAmbience({ over: function (ctx) {
		if (on && WIB.api.critters().some(function (c) { return c.partyHat; })) on.hearts.forEach(function (h) { drawHeart(ctx, h); });
	} });
})();
