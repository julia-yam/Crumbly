import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecipeCreateSignal } from './recipe-create-signal';

describe('RecipeCreateSignal', () => {
  let component: RecipeCreateSignal;
  let fixture: ComponentFixture<RecipeCreateSignal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecipeCreateSignal],
    }).compileComponents();

    fixture = TestBed.createComponent(RecipeCreateSignal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
