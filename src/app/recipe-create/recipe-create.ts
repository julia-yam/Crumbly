import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, FormArray, Validators } from '@angular/forms';
import type { ValidatorFn, AsyncValidatorFn, FormGroupDirective } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { timer, switchMap, map, catchError, of } from 'rxjs';
import { RecipeService } from '../services/recipe.service';
import { RecipeApiService } from '../services/recipe-api';
import {
  FORM_ERRORS,
  PLACEHOLDER_IMAGE,
  createEmptyForm,
  getPreviewImage,
  toRecipeFields,
  needsIngredients,
  isTitleTaken,
  getSaveError,
  focusNextField,
} from './recipe-form.utils';
import type { RecipeFormItem, RecipeListField } from './recipe-form.utils';

const noWhitespaceValidator: ValidatorFn = (control) => {
  const value = control.value;

  return typeof value === 'string' && value.length > 0 && value.trim().length === 0
    ? { whitespace: true }
    : null;
};

const trimmedLengthValidator: ValidatorFn = (control) => {
  const value = control.value;

  return typeof value === 'string' && value.trim().length > 0 && value.trim().length < 3
    ? { trimmedMinLength: true }
    : null;
};

const integerValidator: ValidatorFn = (control) => {
  return control.value === null || Number.isInteger(control.value) ? null : { integer: true };
};

const ingredientsValidator: ValidatorFn = (control) => {
  const ingredients = control.get('ingredients')?.value as RecipeFormItem[];
  const steps = control.get('steps')?.value as RecipeFormItem[];

  return needsIngredients(ingredients ?? [], steps ?? []) ? { ingredientsRequired: true } : null;
};

function uniqueTitleValidator(api: RecipeApiService): AsyncValidatorFn {
  return (control) => {
    const title = String(control.value);

    return timer(300).pipe(
      switchMap(() => isTitleTaken(api, title)),
      map((taken) => (taken ? { titleTaken: true } : null)),
      catchError(() => of({ titleCheck: true })),
    );
  };
}

type ItemGroup = FormGroup<{
  text: FormControl<string>;
}>;

@Component({
  imports: [ReactiveFormsModule, RouterLink, RouterLinkActive],
  selector: 'app-recipe-create',
  styleUrl: './recipe-create.scss',
  templateUrl: './recipe-create.html',
})
export class RecipeCreate {
  private readonly recipeService = inject(RecipeService);
  private readonly recipeApi = inject(RecipeApiService);

  readonly isCreating = this.recipeService.isCreating;

  protected readonly messages = FORM_ERRORS;
  protected readonly listFields = ['ingredients', 'steps'] as const;
  protected readonly onEnter = focusNextField;

  protected readonly isSuccessMessageVisible = signal(false);
  protected readonly createError = signal<string | null>(null);

  readonly form = new FormGroup(
    {
      title: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(3),
          noWhitespaceValidator,
          trimmedLengthValidator,
        ],
        asyncValidators: [uniqueTitleValidator(this.recipeApi)],
      }),

      description: new FormControl('', {
        nonNullable: true,
      }),

      category: new FormControl('', {
        nonNullable: true,
      }),

      image: new FormControl(
        {
          value: '',
          disabled: true,
        },
        {
          nonNullable: true,
        },
      ),

      usePlaceholder: new FormControl(true, {
        nonNullable: true,
      }),

      cookingTime: new FormControl<number | null>(null, {
        validators: [Validators.min(1), integerValidator],
      }),

      servings: new FormControl<number | null>(null, {
        validators: [Validators.min(1), integerValidator],
      }),

      ingredients: new FormArray<ItemGroup>([]),

      steps: new FormArray<ItemGroup>([]),
    },
    {
      validators: [ingredientsValidator],
    },
  );

  protected readonly previewImage = toSignal(
    this.form.valueChanges.pipe(map(() => getPreviewImage(this.form.getRawValue()))),
    {
      initialValue: PLACEHOLDER_IMAGE,
    },
  );

  constructor() {
    this.form.controls.usePlaceholder.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((usePlaceholder) => {
        if (usePlaceholder) {
          this.form.controls.image.disable({
            emitEvent: false,
          });
        } else {
          this.form.controls.image.enable({
            emitEvent: false,
          });
        }
      });
  }

  protected addItem(field: RecipeListField): void {
    if (this.isCreating()) {
      return;
    }

    const item = new FormGroup({
      text: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, noWhitespaceValidator],
      }),
    });

    this.form.controls[field].push(item);
    this.form.controls[field].markAsDirty();
  }

  protected removeItem(field: RecipeListField, index: number): void {
    if (this.isCreating()) {
      return;
    }

    this.form.controls[field].removeAt(index);
    this.form.controls[field].markAsDirty();
  }

  protected titleError(): string | null {
    const control = this.form.controls.title;

    if (!control.touched) {
      return null;
    }

    if (control.hasError('required')) {
      return this.messages.titleRequired;
    }

    if (control.hasError('whitespace')) {
      return this.messages.whitespace;
    }

    if (control.hasError('minlength') || control.hasError('trimmedMinLength')) {
      return this.messages.titleLength;
    }

    if (control.hasError('titleTaken')) {
      return this.messages.titleTaken;
    }

    if (control.hasError('titleCheck')) {
      return this.messages.titleCheck;
    }

    return null;
  }

  protected numberError(field: 'cookingTime' | 'servings'): string | null {
    const control = this.form.controls[field];

    if (!control.touched) {
      return null;
    }

    if (control.hasError('min')) {
      return field === 'cookingTime' ? this.messages.timeMin : this.messages.servingsMin;
    }

    if (control.hasError('integer')) {
      return field === 'cookingTime' ? this.messages.timeInteger : this.messages.servingsInteger;
    }

    return null;
  }

  protected onAddRecipe(formDirective: FormGroupDirective): void {
    if (this.isCreating()) {
      return;
    }

    this.createError.set(null);
    this.isSuccessMessageVisible.set(false);

    this.form.markAllAsTouched();

    if (!this.form.valid) {
      return;
    }

    const data = toRecipeFields(this.form.getRawValue());

    this.recipeService.addRecipe(data).subscribe({
      next: () => {
        this.resetFields(formDirective);
        this.isSuccessMessageVisible.set(true);
      },

      error: (error) => {
        console.error(error);
        this.createError.set(getSaveError(error));
      },
    });
  }

  protected resetForm(formDirective: FormGroupDirective): void {
    if (this.isCreating()) {
      return;
    }

    this.resetFields(formDirective);
    this.isSuccessMessageVisible.set(false);
  }

  private resetFields(formDirective: FormGroupDirective): void {
    this.form.controls.ingredients.clear();
    this.form.controls.steps.clear();

    formDirective.resetForm({
      ...createEmptyForm(),
      image: {
        value: '',
        disabled: true,
      },
    });

    this.createError.set(null);
  }

  protected closeSuccessMessage(): void {
    this.isSuccessMessageVisible.set(false);
  }
}
