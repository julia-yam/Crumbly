import { Component, computed, inject, input } from '@angular/core';
import { RecipeCard } from '../recipe-card/recipe-card';
import { RecipeService } from '../services/recipe.service';

@Component({
  imports: [RecipeCard],
  selector: 'app-favorite-recipes',
  styleUrl: './favorite-recipes.scss',
  templateUrl: './favorite-recipes.html',
})
export class FavoriteRecipes {
  private readonly recipeService = inject(RecipeService);

  readonly sort = input<string>();

  readonly loading = this.recipeService.loading;
  readonly error = this.recipeService.error;
  readonly deleteError = this.recipeService.deleteError;
  readonly deletingIds = this.recipeService.deletingIds;

  protected readonly totalCount = this.recipeService.favoriteCount;

  protected readonly removeRecipe = (id: string): void => {
    this.recipeService.removeRecipe(id);
  };

  protected readonly favoriteRecipes = computed(() =>
    this.recipeService.getFavoriteRecipes(this.sort()),
  );

  protected toggleFavorite(id: string): void {
    this.recipeService.toggleFavorite(id);
  }
}
