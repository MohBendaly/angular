import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('should initialize the logged-in state from the token in localStorage', () => {
    localStorage.setItem('token', 'header.payload.signature');

    const service = new AuthService({} as HttpClient);
    let currentState: boolean | undefined;

    service.isLoggedIn$.subscribe((value) => {
      currentState = value;
    });

    expect(currentState).toBeTrue();
  });
});
