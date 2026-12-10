import { Component, computed, inject, effect, input, signal } from '@angular/core';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  switchMap,
  catchError,
  finalize,
  startWith,
  map,
  EMPTY,
} from 'rxjs';
import { RecipeCard } from '../recipe-card/recipe-card';
import { RecipeService } from '../services/recipe.service';

export interface Recipe {
  id: string;
  title: string;
  isFavorite: boolean;
  image: string;
  description: string;
  cookingTime: number | null;
  servings: number | null;
  category: string;
  ingredients: string[];
  steps: string[];
}

@Component({
  imports: [RecipeCard],
  selector: 'app-recipe-list',
  styleUrl: './recipe-list.scss',
  templateUrl: './recipe-list.html',
})
export class RecipeList {
  private readonly recipeService = inject(RecipeService);

  readonly sort = input<string>();

  protected readonly search = signal('');

  private readonly searchResults = signal<Recipe[] | null>(null);
  private readonly searchLoading = signal(false);
  private readonly searchError = signal<string | null>(null);

  readonly loading = computed(() => this.recipeService.loading() || this.searchLoading());

  readonly error = computed(() => this.recipeService.error() ?? this.searchError());

  readonly deleteError = this.recipeService.deleteError;
  readonly deletingIds = this.recipeService.deletingIds;

  protected readonly totalCount = this.recipeService.totalCount;
  protected readonly favoriteCount = this.recipeService.favoriteCount;

  protected readonly recipes = computed(() => {
    const results = this.searchResults();
    const allRecipes = this.recipeService.recipes();

    if (results === null) {
      return allRecipes;
    }

    return results.map((recipe) => {
      const localRecipe = allRecipes.find((item) => item.id === recipe.id);

      return {
        ...recipe,
        isFavorite: localRecipe?.isFavorite ?? recipe.isFavorite,
      };
    });
  });

  constructor() {
    effect(() => {
      console.log('Рецептов в избранном:', this.favoriteCount());
    });

    combineLatest([
      toObservable(this.search).pipe(
        map((value) => value.trim()),
        debounceTime(300),
        startWith(''),
        distinctUntilChanged(),
      ),
      toObservable(this.sort).pipe(distinctUntilChanged()),
      toObservable(this.recipeService.recipesRevision),
    ])
      .pipe(
        switchMap(([search, sort]) => {
          this.searchError.set(null);

          if (!search && sort !== 'title') {
            this.searchResults.set(null);
            return EMPTY;
          }

          this.searchLoading.set(true);

          return this.recipeService.searchRecipes(sort, search).pipe(
            catchError((err) => {
              console.error(err);
              this.searchError.set('Не удалось загрузить рецепты');
              return EMPTY;
            }),
            finalize(() => this.searchLoading.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((recipes) => {
        this.searchResults.set(recipes);
      });
  }

  protected readonly removeRecipe = (id: string): void => {
    this.recipeService.removeRecipe(id);
  };

  protected toggleFavorite(id: string): void {
    this.recipeService.toggleFavorite(id);
  }
}
