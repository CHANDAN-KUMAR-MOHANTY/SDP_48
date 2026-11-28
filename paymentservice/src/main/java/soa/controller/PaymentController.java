package soa.controller;

import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import soa.service.PaymentService;

@RestController
@RequestMapping("api/payments")
public class PaymentController {

	private final PaymentService PS;

	public PaymentController(PaymentService PS) {
		this.PS = PS;
	}

	@PostMapping("pay")
	public Object processPayment(@RequestBody Map<String, Object> paymentRequest) {
		return PS.processPayment(paymentRequest);
	}

	@GetMapping("receipt/{transactionId}")
	public Object getReceipt(@PathVariable String transactionId) {
		return PS.getReceiptByTransactionId(transactionId);
	}

	@GetMapping("receipt/booking/{bookingReference}")
	public Object getReceiptByBooking(@PathVariable String bookingReference) {
		return PS.getReceiptByBookingReference(bookingReference);
	}

	@GetMapping("contractor/{username}")
	public Object getPaymentsByContractor(@PathVariable String username) {
		return PS.getPaymentsByContractor(username);
	}

	@GetMapping
	public Object getAllPayments() {
		return PS.getAllPayments();
	}

	@GetMapping(value = "receipt/{transactionId}/view", produces = MediaType.TEXT_HTML_VALUE)
	public String viewHtmlReceipt(@PathVariable String transactionId) {
		return PS.generateHtmlReceipt(transactionId);
	}
}
