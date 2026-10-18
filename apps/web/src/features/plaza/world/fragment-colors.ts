import type { PropKind } from './scenes';
export function fragmentColors(
  kind: PropKind,
  color: string,
  variant = 0,
): readonly string[] {
  switch (kind) {
    case 'pond-dock':
      return ['#e6c18f', '#f4ddb1', '#c5a078', '#e3c093'];
    case 'pond-bucket': return ['#edc99a','#cfa87e','#a9c7ce','#8bcfd8'];
    case 'tree':
      return [color, color, variant === 1 ? '#f1e6bf' : '#d9b48d', color];
    case 'sky-screen':
      return ['#d3f2ff', '#c9e7f6', '#e7faff', '#b7d8eb'];
    case 'house':
      return ['#f6c395', '#ff9e89', '#f6c395', '#75c4e6', '#ffdab0', '#ff9e89'];
    case 'mill':
      return ['#fff9e9', '#f8eed7', '#dbbd8f', '#87b8a3'];
    case 'castle':
      return ['#f6d18e', '#dcb17b', '#ffe4aa', '#ebc38c'];
    case 'flower':
      return variant % 2
        ? ['#b7a7f3', '#a7cdf9', '#d4b4f5', '#a8dba0']
        : ['#ff9dab', '#ffc5ad', '#f6ce76', '#a8dba0'];
    case 'cart':
      return ['#abbcf3', '#88d6d0', '#d5dffe'];
    case 'fence':
      return ['#ebcd98', '#e0bc88', '#f6dfb1'];
    case 'can':
      return ['#61cfdb', '#87dcca', '#b4ebd1'];
    case 'sack':
      return ['#f5d99f', '#d8bc82', '#b7cc8b'];
    case 'stone':
      return ['#b0d2d4', '#96bbca', '#cce5de'];
    case 'basket':
      return ['#e0b47b', '#f6d49a', '#ffb09a'];
    case 'table':
      return ['#f7d59f', '#e9bb83', '#dfb57f'];
    case 'mug':
      return ['#c3b1f4', '#d4c8fa', '#a391d5'];
    case 'plate':
      return ['#95cddd', '#e1f5e9', '#c4e8e4'];
    case 'boat':
      return ['#77c6e7', '#fff0bf', '#ffb5a1'];
    case 'parasol':
      return ['#bda4f3', '#ffd5e5', '#e1c593'];
    case 'bucket':
      return ['#a1b5fa', '#cbd6ff', '#8599e0'];
    case 'shovel':
      return ['#a8d89f', '#e3bf8b', '#d7e9b4'];
    case 'shell':
      return color === '#b6add9'
        ? ['#cebef1', '#b6add9', '#e4d6f8']
        : ['#ffc4b7', '#f4d0bd', '#edaca6'];
    case 'ball':
      return ['#ffe6a7', '#86d8cc', '#ffb49e'];
    case 'driftwood':
      return ['#e1c59b', '#bda27d', '#eecfa4'];
    default:
      return [color];
  }
}
