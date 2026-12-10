import { Component, inject, computed, input, signal, effect } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { RecipeService } from '../services/recipe.service';
import type { RecipeFields } from '../services/recipe.service';
import type { Recipe } from '../recipe-list/recipe-list';

@Component({
  imports: [],
  selector: 'app-recipe-details',
  styleUrl: './recipe-details.scss',
  templateUrl: './recipe-details.html',
})
export class RecipeDetails {
  readonly recipeId = input.required<string>({
    alias: 'id',
  });

  private readonly recipeService = inject(RecipeService);

  readonly isUpdating = this.recipeService.isUpdating;

  readonly recipeResource = rxResource({
    params: () => ({ id: this.recipeId() }),
    stream: ({ params }) => this.recipeService.getRecipeById(params.id),
  });

  readonly loading = this.recipeResource.isLoading;

  readonly error = computed(() => {
    const error = this.recipeResource.error();

    if (!error) {
      return null;
    }

    if (error instanceof HttpErrorResponse && error.status === 404) {
      return 'Рецепт не найден';
    }

    return 'Не удалось загрузить рецепт';
  });

  protected readonly isEditing = signal(false);
  protected readonly editError = signal<string | null>(null);

  readonly computedRecipe = computed(() => {
    if (!this.recipeResource.hasValue()) {
      return undefined;
    }

    const recipe = this.recipeResource.value();

    const localRecipe = this.recipeService.recipes().find((item) => item.id === recipe.id);

    return {
      ...recipe,
      isFavorite: localRecipe?.isFavorite ?? recipe.isFavorite,
    };
  });

  constructor() {
    effect(() => {
      this.recipeId();
      this.isEditing.set(false);
      this.editError.set(null);
    });
  }

  protected toggleFavorite(id: string): void {
    this.recipeService.toggleFavorite(id);
  }

  protected startEditing(): void {
    this.editError.set(null);
    this.isEditing.set(true);
  }

  protected cancelEditing(): void {
    this.editError.set(null);
    this.isEditing.set(false);
  }

  protected saveRecipe(recipe: Recipe, data: RecipeFields): void {
    if (this.isUpdating()) {
      return;
    }

    this.editError.set(null);

    const updatedRecipe = {
      ...recipe,
      ...data,
    };

    this.recipeService.updateRecipe(updatedRecipe).subscribe({
      next: (savedRecipe) => {
        if (this.recipeId() === savedRecipe.id) {
          this.recipeResource.set(savedRecipe);
          this.isEditing.set(false);
        }
      },
      error: (err) => {
        console.error(err);

        if (this.recipeId() !== recipe.id) {
          return;
        }

        if (err instanceof HttpErrorResponse) {
          this.editError.set('Не удалось изменить рецепт');
        } else if (err instanceof Error) {
          this.editError.set(err.message);
        } else {
          this.editError.set('Не удалось изменить рецепт');
        }
      },
    });
  }
}
