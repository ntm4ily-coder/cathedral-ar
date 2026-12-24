// The fourteen Stations of the Cross at St Barnabas.
// Stations with a photo in assets/targets/, in the order they were compiled into
// assets/targets.mind. To add one: add assets/targets/stationN.jpg, put N here (keep the
// order) and recompile (see README). Stations 1 and 14 still need photos.
export const TARGET_ORDER = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
// Titles follow the inscriptions on the panels.
export const STATIONS = [
  { n: 1,  title: 'Jesus is condemned to death', kind: 'story', hook: 'Jesus is sentenced to death. The Way of the Cross around the cathedral begins here.' },
  { n: 2,  title: 'Jesus receives the cross', kind: 'look', hook: 'Look above Jesus: three elders watch from a balcony as he takes up the cross.' },
  { n: 3,  title: 'Jesus falls the first time under the cross', kind: 'look', hook: 'Look at the window above: two elders whisper together as Jesus falls beneath them.' },
  { n: 4,  title: 'Jesus is met by his blessed mother', kind: 'look', hook: 'Look for the palm trees behind Mary. The carver set the scene in the Holy Land.' },
  { n: 5,  title: 'Jesus is helped by Simon of Cyrene', kind: 'story', hook: 'Simon, in a turban, is made to share the weight of the cross, with a soldier on either side.' },
  { n: 6,  title: 'The face of Jesus is wiped by Veronica', flag: 'Original paint visible', kind: 'restore', hook: 'This panel is partly stripped back. Look for traces of the original red and blue paint on the figures.' },
  { n: 7,  title: 'Jesus falls the second time', kind: 'look', hook: 'Look for the soldier pointing the way ahead as Jesus falls for the second time.', model: 'assets/station7.glb',
    // reference painting of the panel in colour, and how it lines up with the scan
    past: 'assets/station7-past.jpg', pastFit: [0.71411, 0.13747, 0.67054, 0.13208],
    // scan width and centre offset, in red-frame widths, so it sits on the real panel
    modelFit: { width: 1.55, dy: 0 } },
  { n: 8,  title: 'Jesus speaks to the daughters of Jerusalem', kind: 'look', hook: 'Look for the mother holding her child among the women of Jerusalem.' },
  { n: 9,  title: 'Jesus falls the third time', kind: 'story', hook: 'The lowest moment: Jesus lies flat beneath the cross, with the city fading into the distance.' },
  { n: 10, title: 'Jesus is stripped of his garments', kind: 'look', hook: 'Look for the ladder waiting in the background, ready for what comes next.' },
  { n: 11, title: 'Jesus is nailed to the cross', kind: 'look', hook: 'Look at the bottom right for the basket of tools beside the cross.' },
  { n: 12, title: 'Jesus dies upon the cross', kind: 'look', hook: 'Look for the INRI sign at the top, with Mary and John standing either side of the cross.' },
  { n: 13, title: 'Jesus is taken down from the cross', kind: 'look', hook: 'Look to the right: an old man holds the crown of thorns.' },
  { n: 14, title: 'Jesus is laid in the tomb', kind: 'story', hook: 'The final station: Jesus is laid in the tomb, and the journey ends.' },
].map((s) => {
  const t = TARGET_ORDER.indexOf(s.n);
  return {
    target: t < 0 ? null : t, photo: t < 0 ? null : `assets/targets/station${s.n}.jpg`,
    model: null, past: null, pastFit: null, flag: null,
    more: 'The carved relief you see today was originally painted as part of Pugin’s scheme for the cathedral. The “Restoring Pugin” project is researching how it first looked. Slide to see an artistic impression of the panel in colour.',
    ...s,
  };
});

// Every target photo is cropped the same way: the red inner frame is 460×635 px inside a
// 561×831 px image (tools/make_targets.py). In MindAR units (target width = 1) that is:
export const PANEL = { w: 460 / 561, h: 635 / 561, y: (831 / 2 - (63.5 + 635 / 2)) / 561 };

// The walking trail: Stations I and XIV are elsewhere in the cathedral, so finishing
// II to XIII completes the tour (and earns the stamp).
export const TRAIL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

// Quiz before the certificate: answers are things the visitor has just seen on the trail.
export const QUIZ = [
  { q: 'Whose colour scheme are you seeing in the app?', options: ['Augustus Pugin', 'Christopher Wren', 'Charles Barry'], answer: 0,
    explain: 'Augustus Welby Northmore Pugin designed the cathedral, a pioneer of the Gothic Revival.' },
  { q: 'Who helps Jesus carry the cross at Station V?', options: ['Veronica', 'Simon of Cyrene', 'A Roman soldier'], answer: 1,
    explain: 'The inscription reads “Jesus is helped by Simon of Cyrene”.' },
  { q: 'What can you still see on Station VI?', options: ['A carved signature', 'Traces of the original paint', 'A hidden doorway'], answer: 1,
    explain: 'Station VI is partly stripped back, showing some of the colour under the white.' },
];

// Caption types, shown as a small label above each station's caption.
export const KINDS = { look: 'Look closer', story: 'The story', restore: 'Restoring Pugin' };

export const roman = (n) => ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV'][n - 1];

// Times when AR is paused for services (24h, local time). Placeholder from the Figma design.
export const QUIET_TIMES = [{ from: '12:00', to: '14:00' }];
