
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-refund-policy',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './refund-policy.html'
})
export class RefundPolicy {

  lastUpdated = '23 November 2026';

}
