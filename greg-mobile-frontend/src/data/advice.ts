/** now = act before driving far. soon = book a check. */
export type Level = 'now' | 'soon';
export type Sign = { id: string; title: string; detail: string; level: Level; /** What to do. Falls back to the part's own `fix`. */ act?: string };
export type Advice = {
  /** The full range from the research. The interval in components.ts starts from its earlier end. */
  schedule: string;
  fix: Record<Level, string>;
  signs: Sign[];
  /** Good moments to look at this part, even without a sign. */
  when?: string[];
  warning?: { title: string; text: string };
};
const now = (id: string, title: string, detail: string, act?: string): Sign => ({ id, title, detail, level: 'now', act });
const soon = (id: string, title: string, detail: string, act?: string): Sign => ({ id, title, detail, level: 'soon', act });

/**
 * From the owner's maintenance research of 31 December 2026. Miles are given in km.
 * Sign ids are saved on the phone, so don't rename them.
 * Brake fluid and airbags have no entry because the research doesn't cover them.
 */
export const ADVICE: Record<string, Advice> = {
  engine_oil: {
    schedule: 'Most cars need new oil every 5,000 to 10,000 km or every 6 months, whichever comes first.',
    fix: { now: 'Change the oil now. Don’t wait for the date or distance.', soon: 'Plan an oil change soon.' },
    signs: [
      now('light', 'Dashboard light', 'The oil pressure, maintenance or check engine light is on.', 'If it is the oil pressure light, stop and switch the engine off. Check the oil level before driving on.'),
      now('gritty', 'Dark, gritty oil', 'It looks thick or black, or has bits in it, instead of smooth and amber.'),
      now('noise', 'Louder engine', 'Ticking, knocking or rumbling.'),
      now('smell', 'Burning smell or smoke', 'Burning oil inside the cabin, or dark exhaust smoke.'),
    ],
  },
  battery: {
    schedule: 'Change it every 3 to 5 years, closer to 3 in a hot climate like Ghana’s, or sooner if it fails a load test.',
    fix: { now: 'Have the battery replaced now. Don’t touch any leaking fluid.', soon: 'Ask for a battery load test and a charging check.' },
    signs: [
      soon('crank', 'Slow to start', 'The engine drags when you turn the key or press start.'),
      soon('jump', 'Needs jump-starts', 'You need a boost more than once in a while.'),
      soon('light', 'Battery light', 'It could be a dying battery or a charging problem.', 'Have both the battery and the alternator tested.'),
      soon('dim', 'Dim lights or odd electronics', 'Headlights dim at idle, or the radio and clock keep resetting.'),
      now('damage', 'Swelling, leaks or a rotten-egg smell', 'The case bulges, or fluid is coming out.'),
      soon('crust', 'White or green build-up', 'A heavy crust on the terminals.', 'Have the terminals cleaned and the battery tested.'),
    ],
  },
  tires: {
    schedule: 'Replace at 1.6 mm of tread, at 10 years old (the spare too), or as soon as you see damage. Have them looked at closely from 5 years.',
    fix: { now: 'Replace this tyre now. A damaged sidewall can’t be repaired safely.', soon: 'Have the tyres, pressure and alignment checked.' },
    signs: [
      now('tread', 'Tread level with the wear bars', 'The small bars across the grooves are flush with the rubber (1.6 mm).', 'Replace the tyres now. Grip in the rain drops sharply at this depth.'),
      now('damage', 'Bulge, deep cut or cracks', 'Also a sidewall puncture, or damage from driving on a flat.'),
      now('ten', '10 years old or more', 'Even if the tread still looks good.', 'Replace the tyres now, even if the tread looks good.'),
      soon('five', '5 years old or more', 'Heat, sun and salty coastal air dry the rubber out.', 'Have a tyre shop inspect them closely.'),
      soon('uneven', 'Uneven wear', 'One edge is wearing faster than the rest.'),
      soon('feel', 'Vibration, more noise or a floaty feel', 'Something changed in how the car rides.'),
    ],
    when: ['To find a tyre’s age, read the last four digits of the DOT code on its side. 2322 means week 23 of 2022.', 'Shop for new tyres a little early if you drive in heavy rain.'],
  },
  coolant: {
    schedule: 'Most cars need new coolant every 3 to 5 years or 48,000 to 160,000 km, whichever comes first.',
    fix: { now: 'Stop and let the engine cool. Never open the cap while it is hot. Find the leak before driving far.', soon: 'Have the coolant checked, and changed if it is dirty.' },
    warning: { title: 'Don’t fill it with plain water', text: 'Plain water boils sooner than coolant and lets the engine rust inside. Use the coolant named in your owner’s manual.' },
    signs: [
      now('heat', 'Running hot, or level keeps dropping', 'The temperature gauge climbs, the engine overheats, or you top up often.'),
      soon('dirty', 'Rusty, cloudy, milky or oily', 'Or there are bits floating in it.'),
      soon('smell', 'Sweet or burnt smell, or gurgling', 'Hissing and gurgling point to trapped air or a leak.'),
      soon('heater', 'Weak cabin heater', 'It blows less warm than it used to.'),
    ],
  },
  transmission_fluid: {
    schedule: 'Irregular fluid changes are a common cause of gearbox failure, so keep to your owner’s manual.',
    fix: { now: 'Stop driving it hard and have a mechanic look now. It may need a rebuild or replacement.', soon: 'Have the fluid checked and the gearbox scanned. This can often be repaired.' },
    signs: [
      now('slip', 'Gears slip, stick or won’t engage', 'Especially if it continues after a fluid check or scan.'),
      now('wear', 'A mechanic found severe wear', 'Internal, heat or low-fluid damage that basic parts can’t fix.', 'Compare the price of a rebuild and a replacement gearbox.'),
      now('repeat', 'Keeps breaking down', 'The repair quote is close to the price of a replacement.', 'Compare the price of a rebuild and a replacement gearbox.'),
      soon('fluid', 'Leak or burnt smell', 'Bright red, dark brown or black fluid under the car, or smoke.'),
      soon('noise', 'Grinding, clunking or whining', 'Also humming, buzzing or shuddering.'),
      soon('shift', 'Late or harsh gear changes', 'Also slow acceleration, or a gearbox or check engine light.'),
    ],
  },
  brake_pads: {
    schedule: 'Most pads last 40,000 to 110,000 km. Replace them sooner if they are down to 2 to 3 mm.',
    fix: { now: 'Don’t keep driving. Have the brakes repaired first.', soon: 'Book a brake service soon.' },
    signs: [
      now('grind', 'Grinding', 'The pad is gone and metal is rubbing on metal.', 'Stop driving and get the brakes repaired now, before the disc is damaged.'),
      now('soft', 'Soft pedal or fluid leak', 'The pedal feels spongy, or sinks.'),
      now('light', 'Brake or ABS light stays on', 'Never ignore one that stays on.', 'Have the brakes checked now.'),
      soon('squeal', 'High-pitched squeal', 'The wear indicator is touching the disc.'),
      soon('shake', 'Shaking when you brake', 'You feel it in the pedal or steering wheel.'),
      soon('pull', 'Pulls to one side or takes longer to stop', 'Uneven wear, a sticking caliper or glazed pads.'),
    ],
  },
  spark_plugs: {
    schedule: 'Change them every 48,000 to 160,000 km. It depends on the plug type.',
    fix: { now: 'Ease off and have the misfire checked now.', soon: 'Have the spark plugs inspected.' },
    signs: [
      now('flash', 'Flashing check engine light', 'This usually means the engine is misfiring.'),
      soon('start', 'Hard to start', 'It turns over for longer before it catches.'),
      soon('rough', 'Rough idle, stalling or hesitation', 'Often when you accelerate.'),
      soon('fuel', 'Uses more fuel or feels weak', 'Without a change in how you drive.'),
      soon('light', 'Steady check engine light', 'Have the code read.'),
    ],
    when: ['Inspect them sooner if you drive in heavy traffic, tow, use dusty roads or can’t rely on fuel quality.'],
  },
  air_filter: {
    schedule: 'Most need replacing every 19,000 to 24,000 km or once a year. Some cars allow longer.',
    fix: { now: 'Replace the filter now.', soon: 'Look at the filter, and replace it if it is dark.' },
    signs: [
      soon('weak', 'Slow or rough engine', 'Sluggish acceleration, rough idle or higher fuel use.'),
      soon('smoke', 'Black exhaust smoke', 'Or a check engine light.'),
      soon('cabin', 'Weak or musty air inside', 'This is the cabin filter. Extra dust inside is a sign too.', 'Replace the cabin air filter.'),
    ],
    when: ['Hold a bright torch behind the filter. If hardly any light comes through, replace it.', 'Wipe out the housing before you fit the new one.'],
  },
  fuel_system: {
    schedule: 'The fuel filter is often changed every 30,000 to 50,000 km. Check your owner’s manual.',
    fix: { now: 'Don’t start the engine. Keep flames away and have the leak found.', soon: 'Have the fuel filter, pump and injectors checked.' },
    signs: [
      now('smell', 'Fuel smell', 'Around the tank, under the bonnet or in the cabin.'),
      soon('refuel', 'Runs badly after filling up', 'This can mean dirty or poor-quality fuel.', 'Have the fuel checked for water or dirt.'),
      soon('start', 'Hard to start', 'Especially after a night parked, or in the heat.'),
      soon('rough', 'Rough idle, sputtering or stalling', 'When you accelerate or stop.'),
      soon('economy', 'Uses more fuel', 'Without a change in how you drive.'),
      soon('light', 'Check engine light', 'Steady or flashing.'),
      soon('whine', 'Whining near the tank', 'It can be a failing fuel pump.'),
    ],
    when: ['After the car has stood for 3 to 6 months, because fuel goes stale.', 'When you buy a used car without service records.'],
  },
  alternator_starter: {
    schedule: 'There is no fixed schedule. Check it when you see a sign, and each time the battery is replaced.',
    fix: { now: 'Have the charging system tested now. The car may not start again.', soon: 'Have the alternator and belt tested.' },
    signs: [
      now('light', 'Battery or charging light', 'It usually means the battery isn’t being charged.'),
      now('dead', 'Dies again after a jump-start', 'Or stalls once the jump leads come off.'),
      now('scorch', 'Hot or scorched smell', 'Like burning wires.', 'Stop, switch the car off and have the wiring checked.'),
      soon('dim', 'Lights dim at idle', 'And get brighter when you rev the engine.'),
      soon('slow', 'Slow windows, weak fan or radio faults', 'The electronics aren’t getting enough power.'),
      soon('whine', 'Whine or squeal', 'It changes with engine speed.'),
    ],
    when: ['With every new battery. A weak alternator can ruin it quickly.', 'Before a long trip, if the car is older or stands for long periods.', 'When the drive belt is cracked, shiny, loose or noisy.'],
  },
  timing_system: {
    schedule: 'Most belts need inspecting or replacing at 80,000 to 160,000 km or 5 to 10 years, whichever comes first.',
    fix: { now: 'Have the belt checked before you drive far. If it breaks it can ruin the engine.', soon: 'Have the timing belt inspected.' },
    signs: [
      now('noise', 'Ticking, clicking or whirring', 'From the cover at the front of the engine.'),
      now('light', 'Engine light with a cam or crank code', 'A mechanic reads the code with a scanner.'),
      soon('rough', 'Rough idle, misfires or hard starts', 'The timing may have slipped.'),
      soon('leak', 'Oil leak near the front of the engine', 'Oil shortens the life of the belt.'),
      soon('unknown', 'No proof of the last change', 'You bought it used and there are no receipts.', 'Treat the belt as due and have it checked.'),
    ],
    when: ['Check earlier if you drive in heavy traffic or high heat, or tow. Rubber ages even when the car is hardly used.'],
  },
  ac_system: {
    schedule: 'Have it checked at least once a year, ideally just before the hottest months.',
    fix: { now: 'Have the AC checked now.', soon: 'Have the AC checked for a leak before it stops cooling.' },
    signs: [
      soon('warm', 'Not as cold as before', 'Often a slow leak or a worn part.'),
      soon('flow', 'Weak airflow', 'Often a clogged cabin air filter.', 'Check the cabin air filter first.'),
      soon('odd', 'Slow to cool, or the fan speed changes', 'Or anything else that isn’t normal for your car.'),
    ],
    when: ['Check the cabin air filter every 24,000 to 48,000 km, sooner on dusty roads.', 'Before a long trip.', 'After any AC repair, have the pressure and temperature checked again.', 'If cooling drops, some workshops suggest a recharge check about every 2 years.'],
  },
  windshield: {
    schedule: 'Look for new chips and cracks every week. Once a month, check the rubber seal, wipers and washer too.',
    fix: { now: 'Have the glass checked now.', soon: 'Have it repaired soon. Heat and rain turn small chips into long cracks.' },
    signs: [
      now('seal', 'Whistling wind or water inside', 'The windshield seal is failing.', 'Have the windshield seal checked now.'),
      soon('hit', 'Something hit the glass', 'Look for a star or round chip.', 'Pull over somewhere safe and look for a chip.'),
      soon('pothole', 'Hit a deep pothole', 'The jolt can turn a small edge chip into a crack.', 'Look closely along the edges of the glass.'),
      soon('rubber', 'Dry or peeling rubber seal', 'Around the edge of the glass.'),
      soon('glare', 'Glare at night or in the rain', 'Fine scratches and pits scatter the light.'),
    ],
    when: ['Before a long trip.', 'Before very hot weather or the rainy season.'],
  },
  windshield_wipers: {
    schedule: 'Test the wipers and washer once a month.',
    fix: { now: 'Replace the blades now.', soon: 'Replace the blades. Worn ones can scratch the glass for good.' },
    signs: [soon('streak', 'Streaks', 'They leave lines of water behind.'), soon('scrape', 'Scraping', 'You hear or feel them drag on the glass.')],
  },
  exhaust_emissions: {
    schedule: 'Have it checked about once a year, or at every service.',
    fix: { now: 'Have the exhaust checked now.', soon: 'Have the exhaust checked for leaks and rust.' },
    signs: [
      now('cabin', 'Exhaust smell in the cabin', 'The fumes can contain carbon monoxide, which can kill.', 'Open the windows, pull over safely and switch the engine off. Don’t drive on until it is checked.'),
      now('roar', 'Sudden roar at start-up', 'A major break, or a stolen catalytic converter.'),
      soon('noise', 'New noises', 'Rumbling, hissing, ticking when cold, or rattling over bumps.'),
      soon('power', 'Weak engine or odd smoke', 'Also higher fuel use or a check engine light.'),
    ],
    when: ['Before a long trip.', 'More often on rough or dusty roads, near the coast, or if you mostly make short trips.'],
  },
  steering_suspension: {
    schedule: 'Have it checked once a year or every 19,000 km, whichever comes first.',
    fix: { now: 'Have the steering and suspension checked before you drive far.', soon: 'Have the suspension checked soon.' },
    signs: [
      now('steer', 'Pulling, wobbling or heavy swaying', 'In corners, in the wind or on a straight road.'),
      now('stance', 'One corner sits lower, or fluid leaks', 'Look around the shocks.'),
      soon('noise', 'Clunking, knocking or creaking', 'Over bumps or when turning.'),
      soon('bounce', 'Bouncing or nose-diving', 'You feel every bump, or the front dips when you brake.'),
      soon('wear', 'Patchy tyre wear', 'Dips, waves or bald spots, though the pressure is right.'),
    ],
    when: ['Right after hitting a deep pothole, kerb or speed bump.', 'More closely from 50,000 km, when shocks start to wear out.', 'Any time the car is on a lift.'],
  },
  lights_bulbs: {
    schedule: 'Walk round and test every light once a month. Do a quick check every week.',
    fix: { now: 'Replace the bulb before you drive in the dark or rain.', soon: 'Have the lights checked.' },
    signs: [
      now('out', 'A light is out', 'Headlight, brake light, indicator or any other.'),
      soon('dim', 'Dim or uneven beams', 'Or lenses that are dirty or hazy.', 'Clean the lenses and have the beams checked.'),
      soon('fast', 'Indicator clicks faster than normal', 'It usually means a bulb has burnt out.'),
      soon('warning', 'Light warning on the dashboard', 'Usually a fault or a burnt bulb.'),
    ],
    when: ['Check headlights, full beam, side lights, indicators, hazards, brake lights, reversing lights, fog lights and the number plate light.', 'Before driving at night, in the rain or on a long trip.', 'After changing a bulb, check how bright it is and where it points.'],
  },
  wheel_alignment: {
    schedule: 'Have it checked once a year or every 10,000 to 16,000 km. Check more often if you drive on rough roads.',
    fix: { now: 'Have the alignment checked now.', soon: 'Check the tyre pressure first, then book an alignment check.' },
    signs: [
      soon('pull', 'Drifts left or right', 'On a flat, straight road.'),
      soon('wheel', 'Steering wheel sits crooked', 'Even when you drive straight.'),
      soon('wear', 'Tyre edges wear faster', 'On the inside or the outside.'),
      soon('shake', 'Vibration, or squealing in slow turns', 'You feel it in the wheel or the cabin.'),
    ],
    when: ['After a deep pothole, a kerb or a minor crash.', 'After fitting new tyres or steering or suspension parts.'],
  },
};
