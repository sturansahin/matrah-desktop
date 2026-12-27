import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';
import { CompanyProfileResponse, UpdateCompanyProfileRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  getProfile(): Promise<CompanyProfileResponse> {
    return firstValueFrom(
      this.http.get<CompanyProfileResponse>(this.apiConfig.endpoint('/api/v1/company'))
    );
  }

  updateProfile(request: UpdateCompanyProfileRequest): Promise<CompanyProfileResponse> {
    return firstValueFrom(
      this.http.put<CompanyProfileResponse>(this.apiConfig.endpoint('/api/v1/company'), request)
    );
  }
}
