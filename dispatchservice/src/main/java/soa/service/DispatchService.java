package soa.service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import soa.model.DispatchRecord;
import soa.repo.DispatchRepo;

@Service
public class DispatchService {

	private final DispatchRepo DR;
	private final DiscoveryClient DC;

	@Value("${gateway.url:http://localhost:8000}")
	private String gatewayUrl;

	public DispatchService(DispatchRepo DR, DiscoveryClient DC) {
		this.DR = DR;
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

	public Object scheduleDispatch(DispatchRecord dispatch) {
		Map<String, Object> response = new HashMap<>();

		if (dispatch.getBookingReference() == null || dispatch.getBookingReference().isBlank() ||
			dispatch.getEquipmentId() == null ||
			dispatch.getSiteLocation() == null || dispatch.getSiteLocation().isBlank() ||
			dispatch.getSiteSupervisorName() == null || dispatch.getSiteSupervisorName().isBlank() ||
			dispatch.getSupervisorContact() == null || dispatch.getSupervisorContact().isBlank()) {

			response.put("code", 400);
			response.put("status", "Validation Failed");
			response.put("message", "Missing required fields: bookingReference, equipmentId, siteLocation, siteSupervisorName, supervisorContact");
			return response;
		}

		dispatch.setDispatchTrackingNumber("TRK-DISP-" + (System.currentTimeMillis() % 1000000));
		dispatch.setDispatchStatus("SCHEDULED");
		dispatch.setDispatchDateTime(LocalDateTime.now().toString());

		try {
			DispatchRecord saved = DR.save(dispatch);

			// Workflow step: Update equipment status during dispatch execution
			try {
				String equipmentBase = getServiceBaseUrl("equipmentservice");
				String statusUpdateUrl = equipmentBase + "/api/equipment/" + dispatch.getEquipmentId() + "/status";
				RestClient client = RestClient.create();
				Map<String, String> statusBody = Map.of(
					"status", "IN_DISPATCH",
					"location", dispatch.getSiteLocation()
				);
				client.put()
						.uri(statusUpdateUrl)
						.contentType(MediaType.APPLICATION_JSON)
						.body(statusBody)
						.retrieve()
						.toBodilessEntity();
			} catch (Exception ex) {
				System.err.println("[DispatchService] Warning: Could not update equipment status: " + ex.getMessage());
			}

			// Workflow step: Notify contractor that equipment is ready for dispatch
			try {
				String recipient = resolveContractorUsername(saved.getBookingReference());
				sendDispatchNotification(
					recipient,
					saved.getBookingReference(),
					saved.getEquipmentId(),
					saved.getEquipmentName(),
					"READY_FOR_DISPATCH",
					"Equipment Scheduled & Ready for Dispatch",
					"Equipment [" + (saved.getEquipmentName() != null ? saved.getEquipmentName() : "ID #" + saved.getEquipmentId())
						+ "] is scheduled and ready for dispatch to " + saved.getSiteLocation()
						+ ". Tracking: " + saved.getDispatchTrackingNumber()
				);
			} catch (Exception notifEx) {
				System.err.println("[DispatchService] Warning: Could not notify ready for dispatch: " + notifEx.getMessage());
			}

			response.put("code", 200);
			response.put("status", "Asset Dispatch Scheduled Successfully");
			response.put("dispatchTrackingNumber", saved.getDispatchTrackingNumber());
			response.put("bookingReference", saved.getBookingReference());
			response.put("siteLocation", saved.getSiteLocation());
			response.put("dispatchStatus", saved.getDispatchStatus());
			response.put("data", saved);

		} catch (Exception e) {
			response.put("code", 500);
			response.put("status", "Dispatch Scheduling Error");
			response.put("message", e.getMessage());
		}

		return response;
	}

	public Object updateDispatchStatus(Long id, String status) {
		Map<String, Object> response = new HashMap<>();

		Optional<DispatchRecord> opt = DR.findById(id);
		if (opt.isEmpty()) {
			response.put("code", 404);
			response.put("message", "Dispatch record not found with ID: " + id);
			return response;
		}

		DispatchRecord dispatch = opt.get();
		String upperStatus = status.toUpperCase();
		dispatch.setDispatchStatus(upperStatus);
		DR.save(dispatch);

		// Handle equipment status synchronization during dispatch execution
		try {
			String equipmentBase = getServiceBaseUrl("equipmentservice");
			String statusUpdateUrl = equipmentBase + "/api/equipment/" + dispatch.getEquipmentId() + "/status";
			RestClient client = RestClient.create();

			String targetEquipmentStatus = "IN_DISPATCH";
			String targetLocation = dispatch.getSiteLocation();

			if ("DELIVERED_ON_SITE".equalsIgnoreCase(upperStatus)) {
				targetEquipmentStatus = "DELIVERED_ON_SITE";
			} else if ("RETURNED".equalsIgnoreCase(upperStatus)) {
				targetEquipmentStatus = "AVAILABLE";
				targetLocation = "Central Depot Yard";
			}

			Map<String, String> statusBody = Map.of(
				"status", targetEquipmentStatus,
				"location", targetLocation
			);

			client.put()
					.uri(statusUpdateUrl)
					.contentType(MediaType.APPLICATION_JSON)
					.body(statusBody)
					.retrieve()
					.toBodilessEntity();

		} catch (Exception ex) {
			System.err.println("[DispatchService] Warning: Could not sync equipment status: " + ex.getMessage());
		}

		// Trigger notifications based on dispatch lifecycle status
		try {
			String recipient = resolveContractorUsername(dispatch.getBookingReference());
			String eqName = dispatch.getEquipmentName() != null ? dispatch.getEquipmentName() : "Equipment #" + dispatch.getEquipmentId();

			if ("IN_TRANSIT".equalsIgnoreCase(upperStatus) || "DISPATCHED".equalsIgnoreCase(upperStatus)) {
				sendDispatchNotification(
					recipient,
					dispatch.getBookingReference(),
					dispatch.getEquipmentId(),
					eqName,
					"EQUIPMENT_DISPATCHED",
					"Equipment Dispatched & In Transit",
					"Machine [" + eqName + "] has been dispatched to " + dispatch.getSiteLocation()
						+ ". Tracking Number: " + dispatch.getDispatchTrackingNumber()
				);
			} else if ("DELIVERED_ON_SITE".equalsIgnoreCase(upperStatus)) {
				sendDispatchNotification(
					recipient,
					dispatch.getBookingReference(),
					dispatch.getEquipmentId(),
					eqName,
					"DELIVERED_ON_SITE",
					"Equipment Delivered to Job Site",
					"Machine [" + eqName + "] has arrived and was delivered to " + dispatch.getSiteLocation()
						+ ". It is now ready for site operations."
				);
			} else if ("RETURNED".equalsIgnoreCase(upperStatus)) {
				sendDispatchNotification(
					recipient,
					dispatch.getBookingReference(),
					dispatch.getEquipmentId(),
					eqName,
					"EQUIPMENT_AVAILABLE",
					"Equipment Returned & Available for Rental",
					"Equipment [" + eqName + "] rental period has ended and asset was returned. Machine is now AVAILABLE for new rentals."
				);
			}
		} catch (Exception notifEx) {
			System.err.println("[DispatchService] Warning: Could not trigger status notification: " + notifEx.getMessage());
		}

		response.put("code", 200);
		response.put("status", "Dispatch Status Updated Successfully");
		response.put("dispatchTrackingNumber", dispatch.getDispatchTrackingNumber());
		response.put("currentStatus", dispatch.getDispatchStatus());
		response.put("data", dispatch);

		return response;
	}

	public Object getTrackingDetails(String trackingNumber) {
		Map<String, Object> response = new HashMap<>();
		DispatchRecord record = DR.findByDispatchTrackingNumber(trackingNumber);
		if (record == null) {
			response.put("code", 404);
			response.put("message", "Tracking record not found for: " + trackingNumber);
			return response;
		}
		response.put("code", 200);
		response.put("data", record);
		return response;
	}

	public Object getDispatchesByBooking(String bookingReference) {
		Map<String, Object> response = new HashMap<>();
		try {
			List<DispatchRecord> list = DR.findByBookingReference(bookingReference);
			response.put("code", 200);
			response.put("bookingReference", bookingReference);
			response.put("count", list.size());
			response.put("data", list);
		} catch (Exception e) {
			response.put("code", 500);
			response.put("message", e.getMessage());
		}
		return response;
	}

	public Object getAllDispatches() {
		Map<String, Object> response = new HashMap<>();
		try {
			List<DispatchRecord> list = DR.findAll();
			response.put("code", 200);
			response.put("count", list.size());
			response.put("data", list);
		} catch (Exception e) {
			response.put("code", 500);
			response.put("message", e.getMessage());
		}
		return response;
	}

	private void sendDispatchNotification(String recipient, String bookingRef, Long equipmentId, String equipmentName, String type, String title, String message) {
		try {
			String notifBase = getServiceBaseUrl("notificationservice");
			String notifUrl = notifBase + "/api/notifications/send";
			RestClient client = RestClient.create();

			Map<String, Object> body = new HashMap<>();
			body.put("recipientUsername", recipient != null ? recipient : "contractor_user");
			body.put("bookingReference", bookingRef);
			body.put("equipmentId", equipmentId);
			body.put("equipmentName", equipmentName);
			body.put("notificationType", type);
			body.put("title", title);
			body.put("message", message);

			client.post()
					.uri(notifUrl)
					.contentType(MediaType.APPLICATION_JSON)
					.body(body)
					.retrieve()
					.toBodilessEntity();
		} catch (Exception ex) {
			System.err.println("[DispatchService] Warning: Could not send notification: " + ex.getMessage());
		}
	}

	@SuppressWarnings("unchecked")
	private String resolveContractorUsername(String bookingRef) {
		try {
			String rentalBase = getServiceBaseUrl("rentalservice");
			String url = rentalBase + "/api/rentals/reference/" + bookingRef;
			RestClient client = RestClient.create();
			Map<String, Object> resp = client.get()
					.uri(url)
					.accept(MediaType.APPLICATION_JSON)
					.retrieve()
					.body(Map.class);
			if (resp != null && resp.containsKey("booking")) {
				Map<String, Object> b = (Map<String, Object>) resp.get("booking");
				return (String) b.get("contractorUsername");
			}
		} catch (Exception ignored) {}
		return "contractor_user";
	}
}
