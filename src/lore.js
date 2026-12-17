// Lore, Radio Transmissions, and VHS Field Logs faithful to
// "MULDOON'S LOG - Volume One" (Isla Nublar, September 1991)

export const RADIO_EVENTS = {
  intro: [
    { speaker: 'MULDOON [CAM #07]', text: 'September 14, 1991. 23:41. Storm cell knocked out Sector 4 perimeter grid.' },
    { speaker: 'RAY ARNOLD [CONTROL]', text: 'Muldoon, telemetry just dropped across the Raptor Paddock. Three junction breakers tripped offline.' },
    { speaker: 'MULDOON [CAM #07]', text: 'Bloody Hammond insisted the backup relays would hold. Tell Robbie to stay inside the tower.' },
    { speaker: 'RAY ARNOLD [CONTROL]', text: 'Copy. Reboot Junctions A, B, and C, then return to the Outpost to lock the 10,000-volt fence.' },
  ],
  firstBreaker: [
    { speaker: 'RAY ARNOLD [CONTROL]', text: 'Breaker online! Wait... hold on, Robert. Motion sensors just tripped in the ferns behind you.' },
    { speaker: 'MULDOON [CAM #07]', text: 'They\'ve been testing the fence lines all week, Ray. They never attack the same place twice.' },
  ],
  secondBreaker: [
    { speaker: 'ROBBIE [WATCHTOWER]', text: 'Boss! I\'m looking at the thermal relay—something\'s wrong with the paddock headcount!' },
    { speaker: 'RAY ARNOLD [CONTROL]', text: 'He\'s right. Thermal shows FOUR raptors inside Sector 4. Muldoon, there were only supposed to be three.' },
    { speaker: 'MULDOON [CAM #07]', text: 'The Big One brought packmates... Keep your head down. One junction left.' },
  ],
  allBreakers: [
    { speaker: 'RAY ARNOLD [CONTROL]', text: 'All three junctions are hot! Grid capacitors charging—get back to the Warden\'s Outpost and throw the lockout switch!' },
    { speaker: 'MULDOON [CAM #07]', text: 'Copy, Ray. Moving fast—they know the fence is coming back up.' },
  ],
  firstSpotting: [
    { speaker: 'MULDOON [CAM #07]', text: 'Hold still... eyes in the brush. Don\'t turn your back on them.' },
  ],
  nearBreach: [
    { speaker: 'MULDOON [CAM #07]', text: 'Look at that wire. Bent clean from the inside. She remembered where the voltage dipped.' },
  ],
};

export const VHS_LOGS = [
  {
    id: 'log-01',
    code: 'LOG #01 // SEP 04 1991',
    title: 'Testing the Fences',
    location: 'Warden\'s Outpost Desk',
    body: [
      '[CAMCORDER AUDIO — ROBERT MULDOON]',
      '"We clocked the alpha female—the Big One—throwing herself against the north wire at 03:00. Not randomly. Systematically."',
      '"First Section 4, then 7, then 11. She never touches the same insulator twice. They remember."',
      '"Sent a memo to Hammond requesting heavier containment and tranquilizer launchers. Denied. \'Too expensive for the image.\'"',
    ],
  },
  {
    id: 'log-02',
    code: 'LOG #02 // SEP 08 1991',
    title: 'The Fourth Raptor',
    location: 'Abandoned Jeep #18',
    body: [
      '[CAMCORDER AUDIO — MULDOON & ROBBIE HADIRA]',
      'ROBBIE: "Boss, I counted three at feeding. Then I saw a shadow cross behind the crane."',
      'MULDOON: "Wu swore the lysine contingency and chromosome locks made breeding impossible."',
      'ROBBIE: "Then what the hell was staring at us from the ferns?"',
      'MULDOON: "Keep the SPAS-12 loaded, Robbie. Four animals means a coordinated flank."',
    ],
  },
  {
    id: 'log-06',
    code: 'LOG #06 // SEP 11 1991',
    title: 'Feeding Gantry Incident',
    location: 'Sector B — Feeding Gantry',
    body: [
      '[CAMCORDER AUDIO — ROBERT MULDOON]',
      '"Robbie tried naming the heifer before the hoist lowered it. Told him never name raptor chow."',
      '"The pack didn\'t even touch the harness for forty seconds. Two sat motionless in the treeline watching the gantry ladder instead."',
      '"They weren\'t hungry. They were timing how long it took the gate motor to close."',
    ],
  },
  {
    id: 'log-10',
    code: 'LOG #10 // SEP 14 1991',
    title: 'Storm & Telemetry Blindspot',
    location: 'Sector C — Maintenance Shed',
    body: [
      '[EMERGENCY LOG — RAY ARNOLD / MULDOON]',
      '"Tropical squall hit early. Arnold\'s control room monitors missed a 14-minute drop on the Sector 4 perimeter bus."',
      '"Fourteen minutes in the dark with lethal, problem-solving predators."',
      '"If anyone finds this tape—shut the whole bloody park down. They should all be destroyed."',
    ],
  },
];
