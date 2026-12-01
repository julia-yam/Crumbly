import { InjectionToken } from '@angular/core';

interface RecipeConfig { maxRecipes: number; }

export const RECIPE_CONFIG = new InjectionToken<RecipeConfig>('RecipeConfig', {
  providedIn: 'root',
  factory: () => ({ maxRecipes: 5 }),
});
