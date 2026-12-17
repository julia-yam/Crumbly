import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  form,
  FormField,
  required,
  minLength,
  min,
  validate,
  validateAsync,
  applyEach,
  disabled,
  submit,
} from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { RecipeService } from '../services/recipe.service';
import { RecipeApiService } from '../services/recipe-api';
import {
  FORM_ERRORS,
  createEmptyForm,
  getPreviewImage,
  toRecipeFields,
  needsIngredients,
  isTitleTaken,
  getSaveError,
  focusNextField,
} from '../recipe-create/recipe-form.utils';
import type { RecipeFormModel, RecipeListField } from '../recipe-create/recipe-form.utils';

@Component({
  imports: [FormField, RouterLink, RouterLinkActive],
  selector: 'app-recipe-create-signal',
  styleUrl: '../recipe-create/recipe-create.scss',
  templateUrl: './recipe-create-signal.html',
})
export class RecipeCreateSignal {
  private readonly recipeService = inject(RecipeService);
  private readonly recipeApi = inject(RecipeApiService);

  protected readonly messages = FORM_ERRORS;
  protected readonly listFields = ['ingredients', 'steps'] as const;
  protected readonly onEnter = focusNextField;

  protected readonly isSuccessMessageVisible = signal(false);
  protected readonly createError = signal<string | null>(null);

  readonly model = signal<RecipeFormModel>(createEmptyForm());

  readonly form = form(this.model, (path) => {
    required(path.title, {
      message: this.messages.titleRequired,
    });

    minLength(path.title, 3, {
      message: this.messages.titleLength,
    });

    validate(path.title, ({ value }) => {
      const title = value();

      if (title.length === 0) {
        return null;
      }

      const trimmedTitle = title.trim();

      if (trimmedTitle.length === 0) {
        return {
          kind: 'whitespace',
          message: this.messages.whitespace,
        };
      }

      if (trimmedTitle.length < 3) {
        return {
          kind: 'trimmedMinLength',
          message: this.messages.titleLength,
        };
      }

      return null;
    });

    min(path.cookingTime, 1, {
      message: this.messages.timeMin,
    });

    validate(path.cookingTime, ({ value }) => {
      const time = value();

      return time === null || Number.isInteger(time)
        ? null
        : {
            kind: 'integer',
            message: this.messages.timeInteger,
          };
    });

    min(path.servings, 1, {
      message: this.messages.servingsMin,
    });

    validate(path.servings, ({ value }) => {
      const servings = value();

      return servings === null || Number.isInteger(servings)
        ? null
        : {
            kind: 'integer',
            message: this.messages.servingsInteger,
          };
    });

    disabled(path.image, {
      when: ({ valueOf }) => valueOf(path.usePlaceholder),
    });

    applyEach(path.ingredients, (item) => {
      required(item.text, {
        message: this.messages.itemRequired,
      });

      validate(item.text, ({ value }) => {
        const text = value();

        return text.length > 0 && text.trim().length === 0
          ? {
              kind: 'whitespace',
              message: this.messages.itemRequired,
            }
          : null;
      });
    });

    applyEach(path.steps, (item) => {
      required(item.text, {
        message: this.messages.itemRequired,
      });

      validate(item.text, ({ value }) => {
        const text = value();

        return text.length > 0 && text.trim().length === 0
          ? {
              kind: 'whitespace',
              message: this.messages.itemRequired,
            }
          : null;
      });
    });

    validate(path, ({ value }) => {
      const data = value();

      return needsIngredients(data.ingredients, data.steps)
        ? {
            kind: 'ingredientsRequired',
            message: this.messages.ingredientsRequired,
          }
        : null;
    });

    validateAsync(path.title, {
      params: ({ value }) => value().trim().toLowerCase(),

      debounce: 300,

      factory: (titleSignal) =>
        rxResource({
          params: () => titleSignal(),

          stream: ({ params: title }) => isTitleTaken(this.recipeApi, title),
        }),

      onSuccess: (taken) =>
        taken
          ? {
              kind: 'titleTaken',
              message: this.messages.titleTaken,
            }
          : null,

      onError: () => ({
        kind: 'titleCheck',
        message: this.messages.titleCheck,
      }),
    });
  });

  readonly isCreating = computed(() => this.recipeService.isCreating() || this.form().submitting());

  protected readonly previewImage = computed(() => getPreviewImage(this.model()));

  protected addItem(field: RecipeListField): void {
    if (this.isCreating()) {
      return;
    }

    this.model.update((model) => ({
      ...model,
      [field]: [...model[field], { text: '' }],
    }));

    this.form[field]().markAsDirty();
  }

  protected removeItem(field: RecipeListField, index: number): void {
    if (this.isCreating()) {
      return;
    }

    this.model.update((model) => ({
      ...model,
      [field]: model[field].filter((_, itemIndex) => itemIndex !== index),
    }));

    this.form[field]().markAsDirty();
  }

  protected titleError(): string | null {
    const control = this.form.title();

    if (!control.touched()) {
      return null;
    }

    if (control.getError('required')) {
      return this.messages.titleRequired;
    }

    if (control.getError('whitespace')) {
      return this.messages.whitespace;
    }

    if (control.getError('minLength') || control.getError('trimmedMinLength')) {
      return this.messages.titleLength;
    }

    if (control.getError('titleTaken')) {
      return this.messages.titleTaken;
    }

    if (control.getError('titleCheck')) {
      return this.messages.titleCheck;
    }

    return control.errors()[0]?.message ?? null;
  }

  protected numberError(field: 'cookingTime' | 'servings'): string | null {
    const control = this.form[field]();

    if (!control.touched()) {
      return null;
    }

    if (control.getError('min')) {
      return field === 'cookingTime' ? this.messages.timeMin : this.messages.servingsMin;
    }

    if (control.getError('integer')) {
      return field === 'cookingTime' ? this.messages.timeInteger : this.messages.servingsInteger;
    }

    return control.errors()[0]?.message ?? null;
  }

  protected async onAddRecipe(event: Event): Promise<void> {
    event.preventDefault();

    if (this.isCreating()) {
      return;
    }

    this.createError.set(null);
    this.isSuccessMessageVisible.set(false);

    try {
      const success = await submit(this.form, {
        ignoreValidators: 'none',

        action: async () => {
          const data = toRecipeFields(this.model());

          await firstValueFrom(this.recipeService.addRecipe(data));
        },
      });

      if (success) {
        this.resetFields();
        this.isSuccessMessageVisible.set(true);
      }
    } catch (error) {
      console.error(error);
      this.createError.set(getSaveError(error));
    }
  }

  protected resetForm(): void {
    if (this.isCreating()) {
      return;
    }

    this.resetFields();
    this.isSuccessMessageVisible.set(false);
  }

  private resetFields(): void {
    this.form().reset(createEmptyForm());
    this.createError.set(null);
  }

  protected closeSuccessMessage(): void {
    this.isSuccessMessageVisible.set(false);
  }
}
