// The fourteen Stations of the Cross at St Barnabas.
// Stations with a photo in assets/targets/, in the order they were compiled into
// assets/targets.mind. To add one: add assets/targets/stationN.jpg, put N here (keep the
// order) and recompile (see README). Stations 1 and 14 still need photos.
export const TARGET_ORDER = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
// Titles follow the inscriptions on the panels.
export const STATIONS = [
  { n: 1,  title: 'Jesus is condemned to death' },
  { n: 2,  title: 'Jesus receives the cross' },
  { n: 3,  title: 'Jesus falls the first time under the cross' },
  { n: 4,  title: 'Jesus is met by his blessed mother' },
  { n: 5,  title: 'Jesus is helped by Simon of Cyrene' },
  { n: 6,  title: 'The face of Jesus is wiped by Veronica' },
  { n: 7,  title: 'Jesus falls the second time', model: 'assets/station7.glb',
    // reference painting of the panel in colour, and how it lines up with the scan
    past: 'assets/station7-past.jpg', pastFit: [0.71411, 0.13747, 0.67054, 0.13208],
    // scan width and centre offset, in red-frame widths, so it sits on the real panel
    modelFit: { width: 1.55, dy: 0 } },
  { n: 8,  title: 'Jesus speaks to the daughters of Jerusalem' },
  { n: 9,  title: 'Jesus falls the third time' },
  { n: 10, title: 'Jesus is stripped of his garments' },
  { n: 11, title: 'Jesus is nailed to the cross' },
  { n: 12, title: 'Jesus dies upon the cross' },
  { n: 13, title: 'Jesus is taken down from the cross' },
  { n: 14, title: 'Jesus is laid in the tomb' },
].map((s) => {
  const t = TARGET_ORDER.indexOf(s.n);
  return {
    target: t < 0 ? null : t, photo: t < 0 ? null : `assets/targets/station${s.n}.jpg`,
    model: null, past: null, pastFit: null,
    hook: 'Pugin designed this panel in full colour. It was later painted over in white.',
    more: 'The carved relief you see today was originally painted as part of Pugin’s scheme for the cathedral. The “Restoring Pugin” project is researching how it first looked. Slide to see an artistic impression of the panel in colour.',
    ...s,
  };
});

// Every target photo is cropped the same way: the red inner frame is 460×635 px inside a
// 561×831 px image (tools/make_targets.py). In MindAR units (target width = 1) that is:
export const PANEL = { w: 460 / 561, h: 635 / 561, y: (831 / 2 - (63.5 + 635 / 2)) / 561 };

export const roman = (n) => ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV'][n - 1];

// Times when AR is paused for services (24h, local time). Placeholder from the Figma design.
export const QUIET_TIMES = [{ from: '12:00', to: '14:00' }];
