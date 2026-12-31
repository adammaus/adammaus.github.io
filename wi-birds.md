---
layout: yard
title: WI Birds
permalink: /wi-birds/
description: A pixel-art backyard in Madison, Wisconsin, where the birds and other critters change with the season and the hour.
stylesheet: /assets/my-styles.css
# The yard's scripts (assets/js/wi-birds), in the order they load: the yard,
# its drawing, the engine and what plugs into it, then a file for each critter and scene.
yard_scripts: >-
  yard scenery engine moves hats sound ambience midges things list
  species/bcch species/deju species/wtsp species/sparrows species/amgo species/noca species/blja
  species/amro species/modo species/nuthatches species/brcr species/migrants species/dowo species/rbwo
  species/rhwo species/ybsa species/nofl species/howr species/swallows species/rthu species/amcr species/coha
  species/ghow species/small-owls species/cogd species/mona species/mouse species/egsq species/chip
  species/cago species/bufr species/gbhe species/sacr species/awpe species/cows species/rpbb species/moths species/ecot species/amto
  species/bat species/firefly species/cater species/baor species/cedw species/witu
  events/hawk events/mob events/battle events/chase events/sleigh events/snowman events/party
---

<p class="wi-birds-intro">Welcome to Madison, Wisconsin. Pick a season or time to see who shows up, or stay a while: every five minutes the yard picks new ones by itself.</p>
<p id="birdfeeder-hint" class="birdfeeder-hint">Hover a critter or a plant for its name. Click a critter for its card.</p>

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
		{% comment %} --icon is the picture's place in assets/birds/buttons.png {% endcomment %}
		<div id="birdfeeder-view" class="birdfeeder-view" hidden>
			<div class="birdfeeder-group" role="group" aria-label="Scene">
				<button type="button" data-scene="0" aria-label="Feeder" title="Feeder"><span class="birdfeeder-icon" style="--icon: 0"></span><span class="birdfeeder-name">Feeder</span></button>
				<button type="button" data-scene="1" aria-label="Garden &amp; pond" title="Garden &amp; pond"><span class="birdfeeder-icon" style="--icon: 1"></span><span class="birdfeeder-name">Garden</span></button>
			</div>
			<div class="birdfeeder-group birdfeeder-windows" role="group" aria-label="Season">
				<button type="button" data-season="spring" aria-label="Spring" title="Spring"><span class="birdfeeder-icon" style="--icon: 2"></span><span class="birdfeeder-name">Spring</span></button>
				<button type="button" data-season="summer" aria-label="Summer" title="Summer"><span class="birdfeeder-icon" style="--icon: 3"></span><span class="birdfeeder-name">Summer</span></button>
				<button type="button" data-season="fall" aria-label="Fall" title="Fall"><span class="birdfeeder-icon" style="--icon: 4"></span><span class="birdfeeder-name">Fall</span></button>
				<button type="button" data-season="winter" aria-label="Winter" title="Winter"><span class="birdfeeder-icon" style="--icon: 5"></span><span class="birdfeeder-name">Winter</span></button>
			</div>
			<span class="birdfeeder-break"></span>
			<div class="birdfeeder-group birdfeeder-windows" role="group" aria-label="Time of day">
				<button type="button" data-time="dawn" aria-label="Dawn" title="Dawn"><span class="birdfeeder-icon" style="--icon: 6"></span><span class="birdfeeder-name">Dawn</span></button>
				<button type="button" data-time="day" aria-label="Day" title="Day"><span class="birdfeeder-icon" style="--icon: 7"></span><span class="birdfeeder-name">Day</span></button>
				<button type="button" data-time="dusk" aria-label="Dusk" title="Dusk"><span class="birdfeeder-icon" style="--icon: 8"></span><span class="birdfeeder-name">Dusk</span></button>
				<button type="button" data-time="night" aria-label="Night" title="Night"><span class="birdfeeder-icon" style="--icon: 9"></span><span class="birdfeeder-name">Night</span></button>
			</div>
			<button type="button" class="birdfeeder-single" aria-label="Now" title="Now"><span class="birdfeeder-icon" style="--icon: 10"></span><span class="birdfeeder-name">Now</span></button>
		</div>
		<span class="birdfeeder-break"></span>
		<div id="birdfeeder-controls" class="birdfeeder-controls">
			<button type="button" id="birdfeeder-toggle" class="birdfeeder-single" hidden aria-label="Pause" title="Pause"><span class="birdfeeder-icon" style="--icon: 11"></span><span class="birdfeeder-name">Pause</span></button>
			<button type="button" id="birdfeeder-speed" class="birdfeeder-single" hidden aria-label="Speed 1x" title="Speed 1x"><span class="birdfeeder-icon" style="--icon: 13"></span><span class="birdfeeder-name">1x</span></button>
			<button type="button" id="birdfeeder-sound" class="birdfeeder-single" hidden aria-label="Sound off" title="Sound off"><span class="birdfeeder-icon" style="--icon: 21"></span><span class="birdfeeder-name">Muted</span></button>
			<button type="button" id="birdfeeder-full" class="birdfeeder-single" hidden aria-label="Full screen" title="Full screen"><span class="birdfeeder-icon" style="--icon: 16"></span><span class="birdfeeder-name">Full screen</span></button>
		</div>
	</div>
	<section id="birdfeeder-who" class="birdfeeder-who" aria-label="Who’s around" hidden></section>
	<div id="birdfeeder-tip" class="birdfeeder-tip" role="tooltip" hidden></div>
</div>

{% assign yard_scripts = page.yard_scripts | split: " " %}
{% for script in yard_scripts %}
<script src="{{ "/assets/js/wi-birds/" | append: script | append: ".js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
{% endfor %}
