import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import type { Recipe } from '../recipe-list/recipe-list';

type CreateRecipe = Omit<Recipe, 'id'>;

@Injectable({
  providedIn: 'root',
})
export class RecipeApiService {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/recipes';

  getAll(sort?: string, search?: string): Observable<Recipe[]> {
    let params = new HttpParams();

    if (sort === 'title') {
      params = params.set('_sort', 'title');
    }

    if (search?.trim()) {
      params = params.set('title:contains', search.trim());
    }

    return this.http.get<Recipe[]>(this.url, { params });
  }

  getById(id: string): Observable<Recipe> {
    return this.http.get<Recipe>(`${this.url}/${id}`);
  }

  create(recipe: CreateRecipe): Observable<Recipe> {
    return this.http.post<Recipe>(this.url, recipe);
  }

  update(recipe: Recipe): Observable<Recipe> {
    return this.http.put<Recipe>(`${this.url}/${recipe.id}`, recipe);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
