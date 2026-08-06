export const categoryProductMap: Record<number, number[]> = {
  1: [1],
  2: [5, 6],
  3: [2]
};

export const categoryLabels: Record<number, string> = {
  1: 'vêtement',
  2: 'console nintendo',
  3: 'console playstation'
};

export function getCategoryCount(categoryId: number): number {
  return (categoryProductMap[categoryId] || []).length;
}

export function getCategoryLabel(categoryId: number): string {
  return categoryLabels[categoryId] || '';
}
