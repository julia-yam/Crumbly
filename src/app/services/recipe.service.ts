import { Injectable, signal, computed, inject } from '@angular/core';
import type { Recipe } from '../recipe-list/recipe-list';
import { RECIPE_CONFIG } from '../recipe.config';
import { RecipeApiService } from './recipe-api';
import { Observable, throwError, tap, finalize, defer } from 'rxjs';

export type RecipeFields = Omit<Recipe, 'id' | 'isFavorite'>;

@Injectable({
  providedIn: 'root',
})
export class RecipeService {
  private readonly _recipes = signal<Recipe[]>([]);
  private readonly config = inject(RECIPE_CONFIG);
  private readonly recipeApi = inject(RecipeApiService);

  private readonly _recipesRevision = signal(0);
  readonly recipesRevision = this._recipesRevision.asReadonly();

  readonly recipes = this._recipes.asReadonly();
  readonly totalCount = computed(() => this.recipes().length);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly deleteError = signal<string | null>(null);

  private readonly _isCreating = signal(false);
  private readonly _isUpdating = signal(false);
  private readonly _deletingIds = signal<string[]>([]);

  readonly isCreating = this._isCreating.asReadonly();
  readonly isUpdating = this._isUpdating.asReadonly();
  readonly deletingIds = this._deletingIds.asReadonly();

  readonly favoriteCount = computed(
    () => this._recipes().filter((recipe) => recipe.isFavorite).length,
  );

  constructor() {
    this.loadRecipes();
  }

  loadRecipes(): void {
    this.loading.set(true);
    this.error.set(null);

    this.recipeApi
      .getAll()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (recipes) => {
          this._recipes.update((currentRecipes) =>
            recipes.map((recipe) => ({
              ...recipe,
              isFavorite:
                currentRecipes.find((item) => item.id === recipe.id)?.isFavorite ??
                recipe.isFavorite,
            })),
          );
        },
        error: (err) => {
          console.error(err);
          this.error.set('Не удалось загрузить рецепты');
        },
      });
  }

  searchRecipes(sort?: string, search?: string): Observable<Recipe[]> {
    return this.recipeApi.getAll(sort, search);
  }

  getRecipeById(id: string): Observable<Recipe> {
    return this.recipeApi.getById(id).pipe(
      tap({
        next: (receivedRecipe) => {
          this._recipes.update((recipes) => {
            const exists = recipes.some((recipe) => recipe.id === receivedRecipe.id);

            if (exists) {
              return recipes.map((recipe) =>
                recipe.id === receivedRecipe.id
                  ? {
                      ...receivedRecipe,
                      isFavorite: recipe.isFavorite,
                    }
                  : recipe,
              );
            }

            return [...recipes, receivedRecipe];
          });
        },
      }),
    );
  }

  getFavoriteRecipes(sort?: string): Recipe[] {
    const recipes = this.recipes().filter((recipe) => recipe.isFavorite);

    return sort === 'title'
      ? recipes.sort((a, b) => a.title.localeCompare(b.title, 'ru'))
      : recipes;
  }

  addRecipe(data: RecipeFields): Observable<Recipe> {
    return defer(() => {
      if (this.isCreating()) {
        return throwError(() => new Error('Рецепт уже создаётся'));
      }

      if (this.loading()) {
        return throwError(() => new Error('Дождитесь загрузки рецептов'));
      }

      if (this._recipes().length >= this.config.maxRecipes) {
        return throwError(() => new Error('Достигнуто максимальное количество рецептов'));
      }

      const newRecipeData = {
        ...this.prepareRecipeData(data),
        isFavorite: false,
      };

      this._isCreating.set(true);

      return this.recipeApi.create(newRecipeData).pipe(
        tap({
          next: (createdRecipe) => {
            this._recipes.update((recipes) => [...recipes, createdRecipe]);
            this._recipesRevision.update((revision) => revision + 1);
          },
        }),
        finalize(() => this._isCreating.set(false)),
      );
    });
  }

  updateRecipe(recipe: Recipe): Observable<Recipe> {
    return defer(() => {
      if (this.isUpdating()) {
        return throwError(() => new Error('Рецепт уже сохраняется'));
      }

      const updatedRecipeData = {
        ...recipe,
        ...this.prepareRecipeData(recipe),
      };

      this._isUpdating.set(true);

      return this.recipeApi.update(updatedRecipeData).pipe(
        tap({
          next: (updatedRecipe) => {
            this._recipes.update((recipes) =>
              recipes.map((recipe) => (recipe.id === updatedRecipe.id ? updatedRecipe : recipe)),
            );

            this._recipesRevision.update((revision) => revision + 1);
          },
        }),
        finalize(() => this._isUpdating.set(false)),
      );
    });
  }

  removeRecipe(id: string): void {
    if (this.deletingIds().includes(id)) {
      return;
    }

    this.deleteError.set(null);
    this._deletingIds.update((ids) => [...ids, id]);

    this.recipeApi
      .delete(id)
      .pipe(
        finalize(() => {
          this._deletingIds.update((ids) => ids.filter((item) => item !== id));
        }),
      )
      .subscribe({
        next: () => {
          this._recipes.update((recipes) => recipes.filter((recipe) => recipe.id !== id));

          this._recipesRevision.update((revision) => revision + 1);
        },
        error: (err) => {
          console.error(err);
          this.deleteError.set('Не удалось удалить рецепт');
        },
      });
  }

  toggleFavorite(id: string): void {
    this._recipes.update((recipes) =>
      recipes.map((recipe) =>
        recipe.id === id ? { ...recipe, isFavorite: !recipe.isFavorite } : recipe,
      ),
    );
  }

  private prepareRecipeData(data: RecipeFields): RecipeFields {
    const title = data.title.trim();

    if (!title) {
      throw new Error('Введите название рецепта');
    }

    if (
      data.cookingTime !== null &&
      (!Number.isInteger(data.cookingTime) || data.cookingTime <= 0)
    ) {
      throw new Error('Укажите положительное целое время приготовления');
    }

    if (data.servings !== null && (!Number.isInteger(data.servings) || data.servings <= 0)) {
      throw new Error('Укажите положительное целое количество порций');
    }

    return {
      title,
      description: data.description.trim(),
      image: data.image.trim() || 'images/recipe-placeholder.svg',
      cookingTime: data.cookingTime,
      servings: data.servings,
      category: data.category.trim(),
      ingredients: data.ingredients.map((item) => item.trim()).filter(Boolean),
      steps: data.steps.map((item) => item.trim()).filter(Boolean),
    };
  }
}
