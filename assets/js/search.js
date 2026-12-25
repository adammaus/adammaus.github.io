/*
 * The search on /search/. search-index.json has all the field notes, and lunr
 * finds the ones that match. The words are kept in the address (#search=...),
 * so a search can be linked to.
 */
(function () {
	'use strict';

	var input = document.getElementById('search-input');
	var count = document.getElementById('search-count');
	var list = document.getElementById('search-results');
	var notes = [];
	var index = null;

	function build() {
		index = lunr(function () {
			this.ref('id');
			this.field('title', { boost: 10 });
			this.field('excerpt', { boost: 7 });
			this.field('tags', { boost: 5 });
			this.field('content', { boost: 3 });
			notes.forEach(function (note, i) {
				note.id = i;
				this.add(note);
			}, this);
		});
	}

	function find(words) {
		try {
			return index.search(words.toLowerCase());
		} catch (err) { // lunr has its own meaning for signs like : and ~
			return index.search(words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' '));
		}
	}

	function show() {
		var words = input.value.trim();
		list.textContent = '';
		count.textContent = '';
		if (!words || !index) return;

		var found = find(words);
		count.textContent = found.length ? found.length + ' result' + (found.length > 1 ? 's' : '') : 'Nothing found';
		found.forEach(function (result) {
			var note = notes[result.ref];
			var item = list.appendChild(document.createElement('li'));
			var link = item.appendChild(document.createElement('a'));
			link.href = note.url;
			link.innerHTML = note.title; // escaped in search-index.json
			item.appendChild(document.createElement('p')).innerHTML = note.excerpt;
		});
	}

	input.addEventListener('input', function () {
		history.replaceState(null, '', '#search=' + encodeURIComponent(input.value));
		show();
	});

	var asked = /^#search=(.*)/.exec(location.hash);
	if (asked) {
		try { input.value = decodeURIComponent(asked[1]); } catch (err) { input.value = asked[1]; }
	}

	fetch(input.dataset.index).then(function (response) { return response.json(); }).then(function (data) {
		notes = data;
		build();
		show();
	});
})();
