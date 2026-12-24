// The fourteen Stations of the Cross at St Barnabas.
// `target` is the image index in assets/targets.mind (null = no reference photo yet).
// To add a station: put a straight-on photo in assets/targets/, recompile targets.mind
// (see README), then set its `target` index and `photo` here.
export const STATIONS = [
  { n: 1,  title: 'Jesus is condemned to death' },
  { n: 2,  title: 'Jesus carries his cross' },
  { n: 3,  title: 'Jesus falls the first time' },
  { n: 4,  title: 'Jesus meets his mother' },
  { n: 5,  title: 'Simon of Cyrene helps Jesus carry the cross' },
  { n: 6,  title: 'Veronica wipes the face of Jesus' },
  { n: 7,  title: 'Jesus falls the second time', target: 0, photo: 'assets/station7-target.jpg', model: 'assets/station7.glb',
    // reference painting of the panel in colour, and how it lines up with the scan
    past: 'assets/station7-past.jpg', pastFit: [0.71411, 0.13747, 0.67054, 0.13208] },
  { n: 8,  title: 'Jesus meets the women of Jerusalem' },
  { n: 9,  title: 'Jesus falls the third time' },
  { n: 10, title: 'Jesus is stripped of his garments' },
  { n: 11, title: 'Jesus is nailed to the cross' },
  { n: 12, title: 'Jesus dies on the cross' },
  { n: 13, title: 'Jesus is taken down from the cross' },
  { n: 14, title: 'Jesus is laid in the tomb' },
].map((s) => ({
  target: null, photo: null, model: null, past: null, pastFit: null,
  hook: 'Pugin designed this panel in full colour. It was later painted over in white.',
  more: 'The carved relief you see today was originally painted as part of Pugin’s scheme for the cathedral. The “Restoring Pugin” project is researching how it first looked. Slide to see an artistic impression of the panel in colour.',
  ...s,
}));

export const roman = (n) => ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV'][n - 1];

// Times when AR is paused for services (24h, local time). Placeholder from the Figma design.
export const QUIET_TIMES = [{ from: '12:00', to: '14:00' }];
