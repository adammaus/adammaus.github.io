/*
 * WI Birds events: two of a kind settle a squabble.
 *
 * Dark-eyed Juncos keep a pecking order in their winter flocks. Two square
 * off on the snow left of the feeder pole: head thrust forward, bill open,
 * tail fanned to flash the white. Then they flutter up breast to breast
 * and twirl round each other as they climb to about tray height. At the
 * top they break apart: the loser flies off over the feeder roof, and a
 * tuft of slate feather drifts down. The winner glides back down, lands,
 * turns to face us and wears the little crown (the chickadees' crown) for
 * a moment. A third junco stops feeding to watch.
 *
 * American Robins fight over a patch of lawn in the nesting season: they
 * face off and leap at each other feet first until one gives up and flies off.
 *
 * Nobody new drops in while a fight runs; the birds already here carry on.
 * This file only directs the scene. What the birds do in it lives in
 * species/deju.js and species/amro.js (battle()).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var pick = Y.pick;

	function alive(c) { return c && !c.gone; }

	function free(c, def) {
		return c.def === def && !c.gone && !c.leaving && !c.battle && !c.chase && !c.ninja;
	}

	// Let a bird go back to its day (or just forget the battle if it's leaving).
	function release(c, api) {
		if (!alive(c) || !c.battle) return;
		c.crown = false;
		if (c.leaving) {
			// a loser still in the fight has no one to fight now
			if (c.battle.fighting) { c.clear(); api.leave(c); }
			c.battle = null;
			return;
		}
		c.battle.done = true;
		c.clear();
	}

	// o: { name, code, when, every, cx (the fight's axis, on open lawn left of
	// the pole), landX, roles: [winner, loser, watcher...] }
	function addBattle(o) {
		WIB.addEvent({
			name: o.name,
			critter: o.code, // its button sits with the bird
			scene: 0,
			when: o.when,
			every: o.every, // seconds between squabbles
			start: function (api) {
				var s = { t: 0, phase: 'gather', cx: o.cx, landX: o.landX, birds: [] };
				var def = api.species(o.code);
				if (!def) {
					s.over = true; // the sprite didn't load
					return s;
				}
				// birds already on the ground join first, then any others here, then newcomers
				var here = api.critters().filter(function (c) { return free(c, def); });
				here.sort(function (a, b) {
					return (a.y === Y.GROUND && !a.spot ? 0 : 1) - (b.y === Y.GROUND && !b.spot ? 0 : 1);
				});
				var cast = here.slice(0, o.roles.length);
				while (cast.length < o.roles.length) cast.push(api.spawn(def));
				// who wins is anyone's guess
				if (pick([true, false])) cast.splice(0, 2, cast[1], cast[0]);
				cast.forEach(function (c, i) {
					c.clear();
					api.claim(c, null);
					c.crown = false;
					c.landed = true;
					c.battle = { ev: s, role: o.roles[i].role, x: o.roles[i].x, face: o.roles[i].face, wasSummoned: c.summoned };
					c.summoned = true; // stays for it, whatever the hour
					s.birds.push(c);
				});
				s.winner = cast[0];
				s.loser = cast[1];
				return s;
			},
			update: function (s, dt, api) {
				if (s.over) return true;
				api.calm(2); // nobody new drops in while this runs
				s.t += dt;
				var w = s.winner, l = s.loser;
				// a scare (the hawk) or a missing fighter calls it off
				var broken = !alive(w) || w.leaving || (s.phase !== 'fight' && s.phase !== 'after' && (!alive(l) || l.leaving));
				if (broken || s.t > 60) {
					s.birds.forEach(function (c) { release(c, api); });
					return true;
				}
				if (s.phase === 'gather' && w.battle.ready && l.battle.ready) {
					s.phase = 'standoff';
				} else if (s.phase === 'standoff' && w.battle.squared && l.battle.squared) {
					s.phase = 'fight';
					s.fightAt = s.t;
					s.wx0 = w.x;
					s.lx0 = l.x;
				}
				// over once the winner has had its moment (the watcher goes back to feeding)
				return s.phase === 'after' && !w.battle;
			}
		});
	}

	var J = Y.OX + 66, R = Y.OX + 70;
	addBattle({
		name: 'Junco battle',
		code: 'deju',
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'] },
		every: [600, 1800],
		cx: J, landX: J + 14,
		roles: [
			{ role: 'winner', x: J - 14, face: 1 },
			{ role: 'loser', x: J + 20, face: -1 },
			{ role: 'watch', x: Y.OX + 158, face: -1 }
		]
	});
	addBattle({
		name: 'Robin battle',
		code: 'amro',
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'] },
		every: [1200, 3000],
		cx: R, landX: R - 4,
		roles: [
			{ role: 'winner', x: R - 19, face: 1 },
			{ role: 'loser', x: R + 17, face: -1 }
		]
	});
})();
