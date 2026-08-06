import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ImageService {
  private basePath = '/assets/produits/';
  private defaultImage = '';

  getImageUrl(imageName: string): string {
    if (!imageName) {
      return '' ;
    }
    return this.basePath + imageName;
  }

  handleImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = this.basePath + this.defaultImage;
  }
}
