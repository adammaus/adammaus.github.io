---
layout: page
title: WI Birds
permalink: /wi-birds/
# The yard's scripts (assets/js/wi-birds), in the order they load: the yard,
# its drawing, the engine and what plugs into it, then a file for each critter and scene.
yard_scripts: >-
  yard scenery engine moves ambience things list
  species/bcch species/deju species/wtsp species/sparrows species/amgo species/noca species/blja
  species/amro species/modo species/nuthatches species/brcr species/migrants species/dowo species/rbwo
  species/rhwo species/ybsa species/nofl species/howr species/rthu species/amcr species/coha
  species/ghow species/small-owls species/cogd species/mona species/mouse species/egsq species/chip
  species/cago species/bufr species/gbhe species/cows species/rpbb species/moths species/ecot species/amto
  species/bat species/firefly species/cater
  events/hawk events/mob events/battle events/chase
---

<p class="wi-birds-intro">Welcome to Madison, Wisconsin. Pick a season or time to see who shows up.</p>

<div class="wi-birds">
	<div class="birdfeeder-stage">
		<canvas id="birdfeeder" class="birdfeeder" data-sprites="{{ "/assets/birds/" | relative_url }}" data-version="{{ site.time | date: '%s' }}" role="img" aria-label="A pixel-art Wisconsin backyard with a bird feeder, suet cage, bird bath and bur oak, and a second scene with a garden, a pond and a nest box. Birds and other critters come and go with the season and the time of day; the list below says who’s around."></canvas>
		<button type="button" id="birdfeeder-prev" class="birdfeeder-arrow birdfeeder-arrow-left" hidden>&lsaquo;</button>
		<button type="button" id="birdfeeder-next" class="birdfeeder-arrow birdfeeder-arrow-right" hidden>&rsaquo;</button>
		<div id="birdfeeder-dots" class="birdfeeder-dots" role="group" aria-label="Scenes">
			<button type="button" data-scene="0" aria-label="Feeder"></button>
			<button type="button" data-scene="1" aria-label="Garden &amp; pond"></button>
		</div>
	</div>
	<div id="birdfeeder-bar" class="birdfeeder-bar">
		<div id="birdfeeder-controls" class="birdfeeder-controls">
			<button type="button" id="birdfeeder-toggle" class="birdfeeder-toggle" hidden>Pause</button>
			<button type="button" id="birdfeeder-speed" class="birdfeeder-toggle" title="Speed up time" hidden>Speed 1x</button>
			<button type="button" id="birdfeeder-full" class="birdfeeder-toggle" hidden>Full screen</button>
			<span id="birdfeeder-hint" class="birdfeeder-note">Hover a critter for its name, click it for its card.</span>
		</div>
		<div id="birdfeeder-view" class="birdfeeder-view" hidden>
			<div class="birdfeeder-group" role="group" aria-label="Scene">
				<button type="button" data-scene="0">Feeder</button>
				<button type="button" data-scene="1">Garden &amp; pond</button>
			</div>
			<div class="birdfeeder-group" role="group" aria-label="Season">
				<button type="button" data-season="spring">Spring</button>
				<button type="button" data-season="summer">Summer</button>
				<button type="button" data-season="fall">Fall</button>
				<button type="button" data-season="winter">Winter</button>
			</div>
			<div class="birdfeeder-group" role="group" aria-label="Time of day">
				<button type="button" data-time="dawn">Dawn</button>
				<button type="button" data-time="day">Day</button>
				<button type="button" data-time="dusk">Dusk</button>
				<button type="button" data-time="night">Night</button>
			</div>
			<button type="button" class="birdfeeder-now">Now</button>
		</div>
	</div>
	<section id="birdfeeder-who" class="birdfeeder-who" aria-label="Who’s around" hidden></section>
	<div id="birdfeeder-tip" class="birdfeeder-tip" role="tooltip" hidden></div>
</div>

{% assign yard_scripts = page.yard_scripts | split: " " %}
{% for script in yard_scripts %}
<script src="{{ "/assets/js/wi-birds/" | append: script | append: ".js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
{% endfor %}
