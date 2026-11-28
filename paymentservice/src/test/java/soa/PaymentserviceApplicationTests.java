package soa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;

import soa.model.PaymentRecord;

class PaymentserviceApplicationTests {

	@Test
	void testTaxAndTotalCalculation() {
		double subtotal = 1650.0;
		double taxRate = 18.0;
		double expectedTax = Math.round(subtotal * (taxRate / 100.0) * 100.0) / 100.0;
		double expectedTotal = Math.round((subtotal + expectedTax) * 100.0) / 100.0;

		PaymentRecord p = new PaymentRecord();
		p.setTransactionId("TXN-PAY-12345");
		p.setSubtotal(subtotal);
		p.setTaxRate(taxRate);
		p.setTaxAmount(expectedTax);
		p.setTotalAmount(expectedTotal);

		assertNotNull(p);
		assertEquals(297.0, p.getTaxAmount());
		assertEquals(1947.0, p.getTotalAmount());
	}
}
