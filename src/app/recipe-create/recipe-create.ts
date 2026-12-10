import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RecipeService } from '../services/recipe.service';
import type { RecipeFields } from '../services/recipe.service';

@Component({
  imports: [],
  selector: 'app-recipe-create',
  styleUrl: './recipe-create.scss',
  templateUrl: './recipe-create.html',
})
export class RecipeCreate {
  private readonly recipeService = inject(RecipeService);

  readonly isCreating = this.recipeService.isCreating;

  protected readonly isSuccessMessageVisible = signal(false);
  protected readonly createError = signal<string | null>(null);

  protected readonly previewImage = signal('images/recipe-placeholder.svg');

  protected onAddRecipe(data: RecipeFields): void {
    if (this.isCreating()) {
      return;
    }

    this.createError.set(null);
    this.isSuccessMessageVisible.set(false);

    this.recipeService.addRecipe(data).subscribe({
      next: () => {
        this.isSuccessMessageVisible.set(true);
      },
      error: (err) => {
        console.error(err);

        if (err instanceof HttpErrorResponse) {
          this.createError.set('Не удалось создать рецепт');
        } else if (err instanceof Error) {
          this.createError.set(err.message);
        } else {
          this.createError.set('Не удалось создать рецепт');
        }
      },
    });
  }

  protected closeSuccessMessage(): void {
    this.isSuccessMessageVisible.set(false);
  }
}
