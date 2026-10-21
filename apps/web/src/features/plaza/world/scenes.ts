import type { CompanionKind } from '@snh/contracts/companions';
import type { BurrowProp } from './burrow-layout';
import type { CloudRoomProp } from './cloud-room-layout';
import type { RaftProp } from './raft-layout';
import type { SeaProp } from './sea-life';

export const coreScenes = [
  'meadow',
  'beach',
  'burrow',
  'sky',
  'pond',
  'cloud-room',
  'raft',
] as const;
export type CoreScene = (typeof coreScenes)[number];

export function anotherScene(
  current: CoreScene,
  random = Math.random,
): CoreScene {
  const choices = coreScenes.filter((scene) => scene !== current);
  return choices[Math.floor(random() * choices.length)] ?? current;
}
export const groundDepth = 16;
export type PropKind =
  | BurrowProp
  | CloudRoomProp
  | RaftProp
  | SeaProp
  | 'sky-screen'
  | 'sky-balloon'
  | 'sky-charm'
  | 'house'
  | 'tree'
  | 'pond-dock'
  | 'pond-bucket'
  | 'mill'
  | 'flower'
  | 'cart'
  | 'fence'
  | 'can'
  | 'sack'
  | 'stone'
  | 'basket'
  | 'table'
  | 'mug'
  | 'plate'
  | 'cloud'
  | 'sun'
  | 'castle'
  | 'boat'
  | 'parasol'
  | 'bucket'
  | 'shovel'
  | 'shell'
  | 'ball'
  | 'driftwood';
export type Material =
  'wood' | 'brick' | 'cloth' | 'sand' | 'ceramic' | 'stone' | 'cloud';
export type SceneProp = {
  id: string;
  kind: PropKind;
  x: number;
  w: number;
  h: number;
  color: string;
  material: Material;
  hp: number;
  altitude?: number;
  floats?: boolean;
  activity?: boolean;
  scale?: number;
  variant?: number;
  on?: string;
  offset?: number;
};
type SceneActor = {
  kind: CompanionKind;
  x: number;
  /** Final authored scene dimensions, overriding the species defaults. */
  w?: number;
  h?: number;
  sky?: number;
  asleep?: boolean;
};
export const sceneActors: Record<CoreScene, SceneActor[]> = {
  raft: [],
  'cloud-room': [],
  pond: [],
  sky: [],
  burrow: [],
  meadow: [
    { kind: 'sprout', x: 0.53 },
    { kind: 'ember', x: 0.41 },
    { kind: 'plum', x: 0.672 },
    { kind: 'cloud', x: 0.48, w: 210, h: 156, sky: 0.22, asleep: true },
  ],
  beach: [
    { kind: 'sprout', x: 0.25, sky: 0.5 },
    { kind: 'pebble', x: 0.35 },
    { kind: 'tide', x: 0.71 },
  ],
};
export const sceneProps: Record<CoreScene, SceneProp[]> = {
  raft: [],
  'cloud-room': [],
  pond: [],
  sky: [],
  burrow: [],
  meadow: [
    {
      id: 'house',
      kind: 'house',
      x: 0.13,
      w: 203,
      h: 207,
      color: '#df9572',
      material: 'brick',
      hp: 2320,
    },
    {
      id: 'mill',
      kind: 'mill',
      x: 0.8,
      w: 225,
      h: 350,
      color: '#d7eff5',
      material: 'brick',
      hp: 3120,
      scale: 1.42,
    },
    {
      id: 'fence',
      kind: 'fence',
      x: 0.036,
      w: 82,
      h: 71,
      color: '#c6a97d',
      material: 'wood',
      hp: 1120,
    },
    {
      id: 'cart',
      kind: 'cart',
      x: 0.277,
      w: 107,
      h: 91,
      color: '#a6b8f0',
      material: 'wood',
      hp: 1480,
    },
    {
      id: 'flower-a',
      kind: 'flower',
      x: 0.223,
      w: 62,
      h: 76,
      color: '#ff9dab',
      material: 'ceramic',
      hp: 960,
    },
    {
      id: 'flower-b',
      kind: 'flower',
      x: 0.951,
      w: 70,
      h: 91,
      color: '#b8a0f4',
      variant: 1,
      material: 'ceramic',
      hp: 960,
    },
    {
      id: 'can',
      kind: 'can',
      x: 0.351,
      w: 63,
      h: 57,
      color: '#6dd9df',
      material: 'ceramic',
      hp: 1160,
    },
    {
      id: 'sack',
      kind: 'sack',
      x: 0.724,
      w: 64,
      h: 85,
      color: '#ddc58d',
      material: 'cloth',
      hp: 1240,
    },
    {
      id: 'basket',
      kind: 'basket',
      x: 0.455,
      w: 67,
      h: 58,
      color: '#bc8d60',
      material: 'wood',
      hp: 1240,
      activity: true,
      on: 'table',
      offset: -0.29,
    },
    {
      id: 'table',
      kind: 'table',
      x: 0.53,
      w: 254,
      h: 100,
      color: '#edc28c',
      material: 'wood',
      hp: 1840,
      activity: true,
    },
    {
      id: 'plate',
      kind: 'plate',
      x: 0.53,
      w: 69,
      h: 29,
      color: '#a7d4e5',
      material: 'ceramic',
      hp: 840,
      activity: true,
      on: 'table',
      offset: 0,
    },
    {
      id: 'mug',
      kind: 'mug',
      x: 0.59,
      w: 44,
      h: 45,
      color: '#bba9f0',
      material: 'ceramic',
      hp: 880,
      activity: true,
      on: 'table',
      offset: 0.3,
    },
    {
      id: 'stone',
      kind: 'stone',
      x: 0.93,
      w: 48,
      h: 31,
      color: '#9aafbc',
      material: 'stone',
      hp: 1680,
    },
    {
      id: 'cloud-a',
      kind: 'cloud',
      x: 0.31,
      w: 147,
      h: 96,
      color: '#d7eef4',
      material: 'cloud',
      hp: 800,
      altitude: 0.76,
      floats: true,
      scale: 1.6,
      variant: 0,
    },
    {
      id: 'cloud-b',
      kind: 'cloud',
      x: 0.8,
      w: 176,
      h: 82,
      color: '#e3f3f7',
      material: 'cloud',
      hp: 800,
      altitude: 0.77,
      floats: true,
      scale: 1.55,
      variant: 1,
    },
    {
      id: 'cloud-c',
      kind: 'cloud',
      x: 0.2,
      w: 98,
      h: 92,
      color: '#e0f7f3',
      material: 'cloud',
      hp: 800,
      altitude: 0.58,
      floats: true,
      scale: 1.5,
      variant: 2,
    },
    {
      id: 'cloud-d',
      kind: 'cloud',
      x: 0.64,
      w: 190,
      h: 79,
      color: '#e4f2ff',
      material: 'cloud',
      hp: 800,
      altitude: 0.62,
      floats: true,
      scale: 1.5,
      variant: 3,
    },
    {
      id: 'sun',
      kind: 'sun',
      x: 0.17,
      w: 90,
      h: 90,
      color: '#ffda77',
      material: 'cloud',
      hp: 1600,
      scale: 1.9,
      altitude: 0.82,
      floats: true,
    },
  ],
  beach: [
    {
      id: 'cloud-b',
      kind: 'cloud',
      x: 0.595,
      w: 180,
      h: 88,
      color: '#effcf7',
      material: 'cloud',
      hp: 800,
      altitude: 0.8,
      floats: true,
      scale: 1.5,
      variant: 1,
    },
    {
      id: 'cloud-c',
      kind: 'cloud',
      x: 0.745,
      w: 190,
      h: 81,
      color: '#dff5fa',
      material: 'cloud',
      hp: 800,
      altitude: 0.54,
      floats: true,
      scale: 1.5,
      variant: 3,
    },
    {
      id: 'parasol',
      kind: 'parasol',
      x: 0.148,
      w: 218,
      h: 246,
      color: '#bda4f3',
      material: 'cloth',
      hp: 1960,
    },
    {
      id: 'castle',
      kind: 'castle',
      x: 0.53,
      w: 430,
      h: 355,
      color: '#d9ad70',
      material: 'sand',
      hp: 2160,
      activity: true,
    },
    {
      id: 'boat',
      kind: 'boat',
      x: 0.88,
      w: 193,
      h: 208,
      color: '#77c6e7',
      material: 'wood',
      hp: 1880,
    },
    {
      id: 'bucket',
      kind: 'bucket',
      x: 0.76,
      w: 72,
      h: 78,
      color: '#a1b5fa',
      material: 'ceramic',
      hp: 1120,
      activity: true,
    },
    {
      id: 'shovel',
      kind: 'shovel',
      x: 0.25,
      w: 42,
      h: 96,
      color: '#b1c78c',
      material: 'wood',
      hp: 800,
    },
    {
      id: 'shell',
      kind: 'shell',
      x: 0.3,
      w: 53,
      h: 41,
      color: '#e6a8a1',
      material: 'ceramic',
      hp: 1000,
      activity: true,
    },
    {
      id: 'shell-b',
      kind: 'shell',
      x: 0.939,
      w: 43,
      h: 34,
      color: '#b6add9',
      material: 'ceramic',
      hp: 1000,
    },
    {
      id: 'ball',
      kind: 'ball',
      x: 0.215,
      w: 67,
      h: 67,
      color: '#f4bc65',
      material: 'cloth',
      hp: 1120,
    },
    {
      id: 'driftwood',
      kind: 'driftwood',
      x: 0.095,
      w: 96,
      h: 38,
      color: '#b59d80',
      material: 'wood',
      hp: 1360,
    },
    {
      id: 'stone',
      kind: 'stone',
      x: 0.06,
      w: 62,
      h: 30,
      color: '#91abb9',
      material: 'stone',
      hp: 1600,
    },
    {
      id: 'sun',
      kind: 'sun',
      x: 0.17,
      w: 82,
      h: 82,
      color: '#ffd57c',
      material: 'cloud',
      hp: 1600,
      altitude: 0.82,
      floats: true,
      scale: 1.9,
    },
    {
      id: 'cloud-a',
      kind: 'cloud',
      x: 0.32,
      w: 131,
      h: 86,
      color: '#e0f4f8',
      material: 'cloud',
      hp: 800,
      altitude: 0.77,
      floats: true,
      scale: 1.6,
      variant: 0,
    },
  ],
};
