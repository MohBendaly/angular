import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { Header } from './header';
import { AuthService } from '../../services/auth.service';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let component: Header;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header, RouterTestingModule],
      providers: [
        {
          provide: AuthService,
          useValue: {
            isLoggedIn$: of(false),
            logout: jasmine.createSpy('logout')
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should show the logout button when the user is logged in', () => {
    component.isLoggedIn = true;
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.btn-logout');
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('Déconnexion');
  });
});
