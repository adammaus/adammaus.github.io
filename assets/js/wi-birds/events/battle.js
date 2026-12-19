/*
 * WI Birds event: two Dark-eyed Juncos settle a squabble.
 *
 * Juncos keep a pecking order in their winter flocks. Two of them square
 * off on the snow left of the feeder pole: head thrust forward, bill open,
 * tail fanned to flash the white. Then they flutter up breast to breast
 * and twirl round each other as they climb to about tray height. At the
 * top they break apart: the loser flies off over the feeder roof, and a
 * tuft of slate feather drifts down. The winner glides back down, lands,
 * turns to face us and wears the little crown (the chickadees' crown) for
 * a moment. A third junco stops feeding to watch. Nobody new drops in
 * while it runs; the birds already here carry on.
 *
 * This file only directs the scene. What the juncos do in it lives in
 * species/deju.js (battle()).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var pick = Y.pick;

	var CX = Y.OX + 66; // the fight's axis, over open snow left of the pole

	function alive(c) { return c && !c.gone; }

	function free(c, def) {
		return c.def === def && !c.gone && !c.leaving && !c.battle;
	}

	// Let a bird go back to its day (or just forget the battle if it's leaving).
	function release(c) {
		if (!alive(c) || !c.battle) return;
		c.crown = false;
		if (c.leaving) { c.battle = null; return; }
		c.battle.done = true;
		c.clear();
	}

	WIB.addEvent({
		name: 'Junco battle',
		critter: 'deju', // its button sits with the junco
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dawn', 'day', 'dusk'] },
		every: [600, 1800], // seconds between squabbles
		start: function (api) {
			var s = { t: 0, phase: 'gather', cx: CX, landX: CX + 14, birds: [] };
			var def = api.species('deju');
			if (!def) {
				s.over = true; // the sprite didn't load
				return s;
			}
			// juncos already on the ground join first, then any others here, then newcomers
			var here = api.critters().filter(function (c) { return free(c, def); });
			here.sort(function (a, b) {
				return (a.y === Y.GROUND && !a.spot ? 0 : 1) - (b.y === Y.GROUND && !b.spot ? 0 : 1);
			});
			var cast = here.slice(0, 3);
			while (cast.length < 3) cast.push(api.spawn(def));
			// who wins is anyone's guess
			if (pick([true, false])) cast.splice(0, 2, cast[1], cast[0]);
			var roles = [
				{ role: 'winner', x: CX - 14, face: 1 },
				{ role: 'loser', x: CX + 20, face: -1 },
				{ role: 'watch', x: Y.OX + 158, face: -1 }
			];
			cast.forEach(function (c, i) {
				c.clear();
				api.claim(c, null);
				c.crown = false;
				c.landed = true;
				c.battle = { ev: s, role: roles[i].role, x: roles[i].x, face: roles[i].face, wasSummoned: c.summoned };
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
				s.birds.forEach(release);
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
})();
