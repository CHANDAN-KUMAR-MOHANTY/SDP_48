package soa.service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import soa.model.PaymentRecord;
import soa.repo.PaymentRepo;

@Service
public class PaymentService {

	private final PaymentRepo PR;
	private final DiscoveryClient DC;

	@Value("${gateway.url:http://localhost:8000}")
	private String gatewayUrl;

	public PaymentService(PaymentRepo PR, DiscoveryClient DC) {
		this.PR = PR;
		this.DC = DC;
	}

	private String getServiceBaseUrl(String serviceName) {
		try {
			List<ServiceInstance> instances = DC.getInstances(serviceName.toUpperCase());
			if (instances != null && !instances.isEmpty()) {
				return instances.get(0).getUri().toString();
			}
		} catch (Exception ignored) {}
		return gatewayUrl + "/" + serviceName.toLowerCase();
	}

	@SuppressWarnings("unchecked")
	public Object processPayment(Map<String, Object> request) {
		Map<String, Object> response = new HashMap<>();

		String bookingReference = (String) request.get("bookingReference");
		String paymentMethod = (String) request.getOrDefault("paymentMethod", "UPI");

		if (bookingReference == null || bookingReference.isBlank()) {
			response.put("code", 400);
			response.put("status", "Validation Failed");
			response.put("message", "bookingReference is required");
			return response;
		}

		// Retrieve booking information from rentalservice
		Map<String, Object> bookingData = null;
		try {
			String rentalBase = getServiceBaseUrl("rentalservice");
			String url = rentalBase + "/api/rentals/reference/" + bookingReference;

			RestClient client = RestClient.create();
			Map<String, Object> rentalResp = client.method(HttpMethod.GET)
					.uri(url)
					.accept(MediaType.APPLICATION_JSON)
					.retrieve()
					.body(new ParameterizedTypeReference<Map<String, Object>>() {});

			if (rentalResp != null && rentalResp.containsKey("booking")) {
				bookingData = (Map<String, Object>) rentalResp.get("booking");
			} else if (rentalResp != null && rentalResp.containsKey("data")) {
				bookingData = (Map<String, Object>) rentalResp.get("data");
			}
		} catch (Exception e) {
			System.err.println("[PaymentService] Warning: Could not fetch from rentalservice directly: " + e.getMessage());
		}

		PaymentRecord record = new PaymentRecord();
		record.setBookingReference(bookingReference);
		record.setPaymentMethod(paymentMethod.toUpperCase());
		record.setPaymentStatus("SUCCESS");
		record.setPaymentDate(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
		record.setTransactionId("TXN-PAY-" + (System.currentTimeMillis() % 10000000));

		if (bookingData != null) {
			record.setContractorUsername((String) bookingData.get("contractorUsername"));
			Object eqIdObj = bookingData.get("equipmentId");
			if (eqIdObj instanceof Number) {
				record.setEquipmentId(((Number) eqIdObj).longValue());
			}
			record.setEquipmentName((String) bookingData.get("equipmentName"));
			record.setStartDate((String) bookingData.get("startDate"));
			record.setEndDate((String) bookingData.get("endDate"));
			Object daysObj = bookingData.get("totalDays");
			if (daysObj instanceof Number) {
				record.setTotalDays(((Number) daysObj).longValue());
			}
			Object rateObj = bookingData.get("dailyRate");
			if (rateObj instanceof Number) {
				record.setDailyRate(((Number) rateObj).doubleValue());
			}
			Object costObj = bookingData.get("totalCost");
			double subtotal = costObj instanceof Number ? ((Number) costObj).doubleValue() : 0.0;
			record.setSubtotal(subtotal);
			record.setDeliverySiteAddress((String) bookingData.get("deliverySiteAddress"));
		} else {
			// Fallback: Populate from incoming request if supplied
			record.setContractorUsername((String) request.getOrDefault("contractorUsername", "contractor_user"));
			record.setEquipmentId(request.get("equipmentId") instanceof Number ? ((Number) request.get("equipmentId")).longValue() : 1L);
			record.setEquipmentName((String) request.getOrDefault("equipmentName", "Heavy Equipment"));
			record.setStartDate((String) request.getOrDefault("startDate", "2026-11-28"));
			record.setEndDate((String) request.getOrDefault("endDate", "2026-12-01"));
			record.setTotalDays(request.get("totalDays") instanceof Number ? ((Number) request.get("totalDays")).longValue() : 3L);
			record.setDailyRate(request.get("dailyRate") instanceof Number ? ((Number) request.get("dailyRate")).doubleValue() : 500.0);
			double subtotal = request.get("subtotal") instanceof Number ? ((Number) request.get("subtotal")).doubleValue() : 1500.0;
			record.setSubtotal(subtotal);
			record.setDeliverySiteAddress((String) request.getOrDefault("deliverySiteAddress", "Standard Job Site"));
		}

		double taxRate = 18.0; // 18% GST standard
		double taxAmount = Math.round(record.getSubtotal() * (taxRate / 100.0) * 100.0) / 100.0;
		double totalAmount = Math.round((record.getSubtotal() + taxAmount) * 100.0) / 100.0;

		record.setTaxRate(taxRate);
		record.setTaxAmount(taxAmount);
		record.setTotalAmount(totalAmount);

		try {
			PaymentRecord saved = PR.save(record);

			// Trigger notification to the contractor
			try {
				String notifBase = getServiceBaseUrl("notificationservice");
				String notifUrl = notifBase + "/api/notifications/send";
				RestClient client = RestClient.create();

				Map<String, Object> notifBody = new HashMap<>();
				notifBody.put("recipientUsername", saved.getContractorUsername());
				notifBody.put("bookingReference", saved.getBookingReference());
				notifBody.put("equipmentId", saved.getEquipmentId());
				notifBody.put("equipmentName", saved.getEquipmentName());
				notifBody.put("notificationType", "PAYMENT_CONFIRMED");
				notifBody.put("title", "Payment Confirmed & Official Receipt Generated");
				notifBody.put("message", "Payment of $" + saved.getTotalAmount() + " for " + saved.getEquipmentName()
						+ " (" + saved.getTotalDays() + " days rental) was successfully processed. Transaction ID: "
						+ saved.getTransactionId() + ". Machine is now ready for site dispatch.");

				client.post()
						.uri(notifUrl)
						.contentType(MediaType.APPLICATION_JSON)
						.body(notifBody)
						.retrieve()
						.toBodilessEntity();
			} catch (Exception ex) {
				System.err.println("[PaymentService] Warning: Could not trigger notification: " + ex.getMessage());
			}

			response.put("code", 200);
			response.put("status", "Payment Processed Successfully");
			response.put("transactionId", saved.getTransactionId());
			response.put("bookingReference", saved.getBookingReference());
			response.put("totalAmount", saved.getTotalAmount());
			response.put("receiptUrl", "/paymentservice/api/payments/receipt/" + saved.getTransactionId() + "/view");
			response.put("receiptData", saved);

		} catch (Exception e) {
			response.put("code", 500);
			response.put("status", "Payment Error");
			response.put("message", e.getMessage());
		}

		return response;
	}

	public Object getReceiptByTransactionId(String transactionId) {
		Map<String, Object> response = new HashMap<>();
		Optional<PaymentRecord> opt = PR.findByTransactionId(transactionId);
		if (opt.isEmpty()) {
			response.put("code", 404);
			response.put("message", "Receipt not found for Transaction ID: " + transactionId);
			return response;
		}

		response.put("code", 200);
		response.put("status", "Official Payment Receipt");
		response.put("receipt", opt.get());
		return response;
	}

	public Object getReceiptByBookingReference(String bookingReference) {
		Map<String, Object> response = new HashMap<>();
		List<PaymentRecord> list = PR.findByBookingReferenceOrderByPaymentDateDesc(bookingReference);
		if (list.isEmpty()) {
			response.put("code", 404);
			response.put("message", "No payment receipts found for Booking Reference: " + bookingReference);
			return response;
		}

		response.put("code", 200);
		response.put("status", "Official Payment Receipts");
		response.put("receipts", list);
		return response;
	}

	public Object getPaymentsByContractor(String username) {
		Map<String, Object> response = new HashMap<>();
		List<PaymentRecord> list = PR.findByContractorUsernameOrderByPaymentDateDesc(username);
		response.put("code", 200);
		response.put("contractor", username);
		response.put("totalTransactions", list.size());
		response.put("payments", list);
		return response;
	}

	public Object getAllPayments() {
		Map<String, Object> response = new HashMap<>();
		List<PaymentRecord> list = PR.findAll();
		response.put("code", 200);
		response.put("totalTransactions", list.size());
		response.put("payments", list);
		return response;
	}

	public String generateHtmlReceipt(String transactionId) {
		Optional<PaymentRecord> opt = PR.findByTransactionId(transactionId);
		if (opt.isEmpty()) {
			return "<html><body><h2>Receipt not found for transaction: " + transactionId + "</h2></body></html>";
		}

		PaymentRecord p = opt.get();

		return """
			<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="UTF-8">
				<title>BuildAsset Logistics - Payment Receipt %s</title>
				<style>
					body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6; margin: 0; padding: 40px; }
					.receipt-card { max-width: 750px; margin: 0 auto; background: #ffffff; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); overflow: hidden; border: 1px solid #e5e7eb; }
					.header { background: linear-gradient(135deg, #1e3a8a, #2563eb); color: white; padding: 30px; display: flex; justify-content: space-between; align-items: center; }
					.header h1 { margin: 0; font-size: 24px; letter-spacing: 0.5px; }
					.header p { margin: 5px 0 0; font-size: 14px; opacity: 0.9; }
					.badge-paid { background-color: #10b981; color: white; padding: 6px 16px; border-radius: 20px; font-weight: bold; font-size: 14px; text-transform: uppercase; }
					.content { padding: 30px; }
					.meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px; border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; }
					.meta-item label { font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; display: block; margin-bottom: 4px; }
					.meta-item span { font-size: 15px; font-weight: 500; color: #1f2937; }
					table { width: 100%%; border-collapse: collapse; margin-top: 15px; }
					th { text-align: left; padding: 12px; background-color: #f8fafc; font-size: 13px; color: #475569; border-bottom: 2px solid #e2e8f0; }
					td { padding: 14px 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #334155; }
					.summary-table { width: 50%%; margin-left: auto; margin-top: 20px; }
					.summary-table td { padding: 8px 12px; }
					.summary-table .grand-total { font-size: 18px; font-weight: bold; color: #1e3a8a; border-top: 2px solid #cbd5e1; }
					.footer { text-align: center; padding: 20px; background-color: #f8fafc; border-top: 1px solid #e5e7eb; font-size: 13px; color: #64748b; }
					.btn-print { background-color: #2563eb; color: white; border: none; padding: 10px 22px; border-radius: 6px; font-size: 14px; cursor: pointer; font-weight: 600; margin-top: 15px; }
					.btn-print:hover { background-color: #1d4ed8; }
					@media print { .btn-print { display: none; } body { padding: 0; background-color: white; } .receipt-card { box-shadow: none; border: none; } }
				</style>
			</head>
			<body>
				<div class="receipt-card">
					<div class="header">
						<div>
							<h1>BuildAsset Logistics</h1>
							<p>On-Demand Heavy Machinery & Asset Dispatch System</p>
						</div>
						<div>
							<span class="badge-paid">PAID & VERIFIED</span>
						</div>
					</div>
					<div class="content">
						<div class="meta-grid">
							<div class="meta-item">
								<label>Transaction ID</label>
								<span>%s</span>
							</div>
							<div class="meta-item">
								<label>Booking Reference</label>
								<span>%s</span>
							</div>
							<div class="meta-item">
								<label>Contractor / Client</label>
								<span>%s</span>
							</div>
							<div class="meta-item">
								<label>Payment Date & Time</label>
								<span>%s</span>
							</div>
							<div class="meta-item">
								<label>Payment Method</label>
								<span>%s</span>
							</div>
							<div class="meta-item">
								<label>Delivery Job Site</label>
								<span>%s</span>
							</div>
						</div>

						<h3 style="color:#1f2937; margin-bottom: 10px;">Rented Equipment Breakdown</h3>
						<table>
							<thead>
								<tr>
									<th>Equipment Item</th>
									<th>Rental Period</th>
									<th>Duration</th>
									<th>Daily Rate</th>
									<th style="text-align: right;">Amount</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<td><strong>%s</strong> (ID: #%d)</td>
									<td>%s to %s</td>
									<td>%d Days</td>
									<td>$%.2f / day</td>
									<td style="text-align: right; font-weight: 600;">$%.2f</td>
								</tr>
							</tbody>
						</table>

						<table class="summary-table">
							<tr>
								<td>Rental Subtotal:</td>
								<td style="text-align: right;">$%.2f</td>
							</tr>
							<tr>
								<td>Service Tax / GST (%.1f%%):</td>
								<td style="text-align: right;">$%.2f</td>
							</tr>
							<tr class="grand-total">
								<td>Total Amount Paid:</td>
								<td style="text-align: right;">$%.2f</td>
							</tr>
						</table>

						<div style="text-align: center; margin-top: 25px;">
							<button class="btn-print" onclick="window.print()">Print Receipt</button>
						</div>
					</div>
					<div class="footer">
						<p>Thank you for partnering with BuildAsset Logistics. Your equipment is scheduled and cleared for site dispatch.</p>
						<p style="font-size: 11px; margin: 4px 0 0;">System ID: SDP_48 | Discovery Registry: Netflix Eureka | Secure Cloud API Gateway</p>
					</div>
				</div>
			</body>
			</html>
			""".formatted(
				p.getTransactionId(),
				p.getTransactionId(),
				p.getBookingReference(),
				p.getContractorUsername(),
				p.getPaymentDate(),
				p.getPaymentMethod(),
				p.getDeliverySiteAddress() != null ? p.getDeliverySiteAddress() : "Central Depot / Registered Site",
				p.getEquipmentName() != null ? p.getEquipmentName() : "Heavy Machinery Asset",
				p.getEquipmentId() != null ? p.getEquipmentId() : 0L,
				p.getStartDate() != null ? p.getStartDate() : "N/A",
				p.getEndDate() != null ? p.getEndDate() : "N/A",
				p.getTotalDays() != null ? p.getTotalDays() : 0L,
				p.getDailyRate() != null ? p.getDailyRate() : 0.0,
				p.getSubtotal() != null ? p.getSubtotal() : 0.0,
				p.getSubtotal() != null ? p.getSubtotal() : 0.0,
				p.getTaxRate() != null ? p.getTaxRate() : 18.0,
				p.getTaxAmount() != null ? p.getTaxAmount() : 0.0,
				p.getTotalAmount() != null ? p.getTotalAmount() : 0.0
			);
	}
}
