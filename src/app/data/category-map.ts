export const categoryProductMap: Record<number, number[]> = {
  1: [1, 3, 4],
  2: [5, 6, 7, 8],
  3: [2, 9, 10,11]
};

export const categoryLabels: Record<number, string> = {
  1: 'console Xbox',
  2: 'console nintendo',
  3: 'console playstation'
};

export function getCategoryCount(categoryId: number): number {
  return (categoryProductMap[categoryId] || []).length;
}

export function getCategoryLabel(categoryId: number): string {
  return categoryLabels[categoryId] || '';
}
