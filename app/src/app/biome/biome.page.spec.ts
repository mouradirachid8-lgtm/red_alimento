import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BiomePage } from './biome.page';

describe('BiomePage', () => {
  let component: BiomePage;
  let fixture: ComponentFixture<BiomePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BiomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
