/** Small build recipes share the existing budget, rigid bodies and assembly links. */
export function buildDecoratedAssembly(type, { add, disk, tri, petal }) {
  if (type === 'flower') {
    add('wood', 0, 20, 6, 56, '#37b891');
    petal(-12, 19, 16, 6, '#63ce8c', -0.5);
    petal(12, 7, 15, 6, '#35b98b', 0.5);
    add('candy', 0, 48, 31, 10, '#edb265');
    add('candy', 0, 40, 38, 8, '#ffd48d');
    for (let n = 0; n < 6; n++) {
      const a = (n * Math.PI) / 3 - Math.PI / 2;
      petal(
        Math.cos(a) * 19,
        -25 + Math.sin(a) * 19,
        14,
        10,
        n % 2 ? '#ff7aa7' : '#f65690',
        a,
      );
    }
    disk(0, -25, 12, '#ffce45');
  } else if (type === 'butterfly') {
    for (const side of [-1, 1]) {
      petal(
        side * 25,
        -17,
        24,
        16,
        side < 0 ? '#9e73ed' : '#b081f3',
        side * -0.55,
      );
      petal(side * 22, 15, 18, 14, '#ef7ab5', side * 0.48);
      disk(side * 32, -20, 6, '#f9d468');
      disk(side * 25, 17, 4, '#ffdf9c');
      add('wood', side * 8, -36, 3, 16, '#66bba6');
      disk(side * 9, -44, 3, '#f4cb65');
    }
    petal(0, 0, 7, 29, '#54c6ae', 0);
    disk(0, -29, 9, '#79dcc4');
  } else if (type === 'crab') {
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        const leg = add(
          'wood',
          side * (29 + n * 3),
          8 + n * 8,
          23,
          5,
          '#f8b367',
        );
        if (leg) {
          leg.body.angle = side * (0.3 + n * 0.17);
          leg.body.sync();
        }
      }
      add('wood', side * 34, -14, 8, 22, '#ff9d61');
      tri(side * 39, -32, 17, 23, '#ff704f');
      tri(side * 27, -30, 12, 19, '#ff9d60');
      add('wood', side * 13, -24, 4, 17, '#ffac65');
      disk(side * 13, -33, 5, '#fff3ce');
      disk(side * 13, -34, 2, '#4a6178');
    }
    petal(0, 0, 29, 19, '#ff805b', 0);
  } else if (type === 'sailboat') {
    add('wood', 0, 28, 76, 14, '#e3b46e');
    add('wood', 0, 39, 54, 10, '#bf8455');
    add('candy', 0, 18, 83, 7, '#3bbdaf');
    add('wood', -6, -13, 5, 65, '#eecb8d');
    tri(-23, -13, 31, 45, '#fff0c2');
    tri(16, -9, 35, 54, '#6bcde3');
    tri(4, -50, 20, 10, '#f57691');
    disk(-25, 27, 4, '#eafaff');
    disk(25, 27, 4, '#eafaff');
  } else return false;
  return true;
}
