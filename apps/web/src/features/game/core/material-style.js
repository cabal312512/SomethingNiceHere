// Visual identity shared by the picker, manual spawning and random spawning.
export const materialStyles = {
  candy: {
    shape: 'square',
    colors: [
      '#ff7556',
      '#ffcb32',
      '#36cda1',
      '#489cff',
      '#a46cf1',
      '#f46ca4',
      '#ff9b32',
      '#34c8dc',
      '#ed555f',
      '#7ed543',
    ],
  },
  glass: {
    shape: 'hexagon',
    colors: ['#b4e8e3', '#c1e4f4', '#d5def4', '#d2eee7', '#e5e7f1'],
  },
  rubber: {
    shape: 'circle',
    colors: [
      '#ff8248',
      '#29cba1',
      '#398fff',
      '#a963ef',
      '#ffd139',
      '#f45a99',
      '#28bfda',
      '#ed5f4e',
      '#82d548',
      '#716cf0',
    ],
  },
  wood: {
    shape: 'square',
    colors: ['#d4ac76', '#e5c68f', '#bd9268', '#dec19c', '#ca9e72'],
  },
  jelly: {
    shape: 'circle',
    colors: [
      '#FF658F',
      '#FFAE42',
      '#FFD83D',
      '#93E552',
      '#38DCA8',
      '#38D7E8',
      '#419DFF',
      '#727CFF',
      '#B67AFF',
      '#F078D2',
      '#FF7856',
      '#69E3CB',
      '#FF3F70',
      '#FF8A24',
      '#D83EEA',
      '#25CDB5',
      '#FF4D9A',
      '#48B8FF',
      '#C25AFF',
      '#95EE3E',
      '#FFE343',
    ],
  },
  clay: {
    shape: 'circle',
    colors: [
      '#b956ff',
      '#ff5aa8',
      '#23d9b7',
      '#ffa429',
      '#399fff',
      '#ff6378',
      '#ffe13a',
      '#8de23e',
      '#8074ff',
      '#27d5e4',
      '#ff82a9',
      '#f15dce',
    ],
  },
  foam: {
    shape: 'square',
    colors: [
      '#ffe02f',
      '#ffb136',
      '#a6e346',
      '#3edabd',
      '#ff875a',
      '#ff72b1',
      '#b58bff',
      '#4fcfff',
    ],
  },
  superball: {
    shape: 'circle',
    colors: [
      '#349fdf',
      '#985ce4',
      '#22ba9d',
      '#eb65a4',
      '#e8b537',
      '#527cf0',
      '#ef8c4b',
      '#29bdca',
    ],
  },
  ice: {
    shape: 'hexagon',
    colors: [
      '#9dd8f0',
      '#b9eaf5',
      '#83c7eb',
      '#b8d8f2',
      '#a8dfed',
      '#76cdeb',
      '#99dff1',
      '#a4c8ef',
    ],
  },
};
export function materialColor(material, random = Math.random) {
  const colors = (materialStyles[material] ?? materialStyles.candy).colors;
  return colors[
    Math.min(colors.length - 1, Math.floor(random() * colors.length))
  ];
}
