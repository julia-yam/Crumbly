import { HttpErrorResponse } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import type { RecipeFields } from '../services/recipe.service';
import type { RecipeApiService } from '../services/recipe-api';

export type RecipeListField = 'ingredients' | 'steps';

export interface RecipeFormItem {
  text: string;
}

export type RecipeFormModel = Omit<RecipeFields, 'ingredients' | 'steps'> & {
  usePlaceholder: boolean;
  ingredients: RecipeFormItem[];
  steps: RecipeFormItem[];
};

export const PLACEHOLDER_IMAGE = 'images/recipe-placeholder.svg';

export const FORM_ERRORS = {
  titleRequired: 'Название рецепта обязательно.',
  titleLength: 'Название рецепта не может быть короче 3 символов.',
  whitespace: 'Название рецепта не может состоять только из пробелов.',
  titleTaken: 'Рецепт с таким названием уже существует.',
  titleCheck: 'Не удалось проверить название. Измените его и повторите попытку.',
  timeMin: 'Время приготовления должно быть не меньше 1 минуты.',
  timeInteger: 'Время приготовления должно быть целым числом.',
  servingsMin: 'Количество порций должно быть не меньше 1.',
  servingsInteger: 'Количество порций должно быть целым числом.',
  itemRequired: 'Заполните строку или удалите её.',
  ingredientsRequired: 'Добавьте хотя бы один ингредиент, если указаны шаги приготовления.',
};

export function createEmptyForm(): RecipeFormModel {
  return {
    title: '',
    description: '',
    category: '',
    image: '',
    usePlaceholder: true,
    cookingTime: null,
    servings: null,
    ingredients: [],
    steps: [],
  };
}

export function getPreviewImage(data: Pick<RecipeFormModel, 'image' | 'usePlaceholder'>): string {
  return data.usePlaceholder ? PLACEHOLDER_IMAGE : data.image.trim() || PLACEHOLDER_IMAGE;
}

export function toRecipeFields(model: RecipeFormModel): RecipeFields {
  const { usePlaceholder, ingredients, steps, ...fields } = model;

  return {
    ...fields,
    image: usePlaceholder ? PLACEHOLDER_IMAGE : fields.image.trim() || PLACEHOLDER_IMAGE,
    ingredients: ingredients.map((item) => item.text.trim()).filter(Boolean),
    steps: steps.map((item) => item.text.trim()).filter(Boolean),
  };
}

export function needsIngredients(ingredients: RecipeFormItem[], steps: RecipeFormItem[]): boolean {
  return (
    steps.some((item) => item.text.trim().length > 0) &&
    !ingredients.some((item) => item.text.trim().length > 0)
  );
}

export function isTitleTaken(api: RecipeApiService, title: string): Observable<boolean> {
  const normalizedTitle = title.trim().toLowerCase();

  return api
    .getAll()
    .pipe(
      map((recipes) =>
        recipes.some((recipe) => recipe.title.trim().toLowerCase() === normalizedTitle),
      ),
    );
}

export function getSaveError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    return 'Не удалось создать рецепт';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Не удалось создать рецепт';
}

export function focusNextField(event: Event): void {
  if (!(event instanceof KeyboardEvent)) {
    return;
  }

  if (event.isComposing || event.shiftKey) {
    return;
  }

  if (event.repeat) {
    event.preventDefault();
    return;
  }

  const target = event.target;

  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (!target.matches('input, textarea, select')) {
    return;
  }

  event.preventDefault();

  const formElement = target.closest('form');

  if (!formElement) {
    return;
  }

  const fields = Array.from(formElement.querySelectorAll<HTMLElement>('[data-enter-field]')).filter(
    (field) => !field.matches(':disabled'),
  );

  const currentIndex = fields.indexOf(target);

  if (currentIndex !== -1) {
    fields[currentIndex + 1]?.focus();
  }
}
