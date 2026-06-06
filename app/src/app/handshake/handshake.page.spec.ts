import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HandshakePage } from './handshake.page';

describe('HandshakePage', () => {
  let component: HandshakePage;
  let fixture: ComponentFixture<HandshakePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(HandshakePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
