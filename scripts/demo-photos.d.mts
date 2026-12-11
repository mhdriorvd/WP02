export type DemoVariant = 'sm' | 'md' | 'lg';

export function sourceBaseName(photoId: string): string;
export function galleryFrames(fileNames: string[]): string[];
export function findSourceFile(baseName: string, fileNames: string[]): string | null;
export function variantSizes(width: number, height: number): Record<DemoVariant, [number, number]>;
export function toHex(rgb: { r: number; g: number; b: number }): string;
